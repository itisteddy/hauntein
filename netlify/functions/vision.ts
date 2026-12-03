import { GoogleGenAI, ThinkingLevel, type GenerateContentParameters } from '@google/genai';
import {
  MAX_IMAGE_BYTES,
  type FoodCandidate,
  RATE_LIMIT,
  sanitizeCandidates,
  visionRequestSchema,
} from '../../src/services/contracts';
import { readApiKey, runtimeEnv } from './lib/env';
import {
  applyOverride,
  CAP_OVERRIDE_HEADER,
  createBlobsCapStore,
  reserve,
  resolveCaps,
  type CapStore,
} from './lib/caps';
import { clientIp, errorResponse, json } from './lib/http';
import { createRateLimiter, type RateLimiter } from './lib/rate-limit';

/**
 * Cheapest text-output flash vision model in Netlify's live AI Gateway list
 * (https://api.netlify.com/api/v1/ai-gateway/providers/detailed): $0.25 per 1M input tokens,
 * $1.50 per 1M output tokens.
 */
export const GEMINI_MODEL = 'gemini-3.1-flash-lite';
const UPSTREAM_TIMEOUT_MS = 8000;
const MAX_OUTPUT_TOKENS = 400;

/** Optional VISION_MODEL override. Ignored unless it looks like a plain model id. */
export function resolveModel(env: Record<string, string | undefined>): string {
  const v = env.VISION_MODEL?.trim();
  return v && /^[a-z0-9.-]+$/.test(v) ? v : GEMINI_MODEL;
}

const PROMPT =
  'Look at this meal photo. List each distinct food you can see. For each give a short plain ' +
  'food name, a plausible portion range in grams as lo and hi, and a confidence from 0 to 1. ' +
  'Do not give calories, protein or any other nutrient values. If no food is visible, return an ' +
  'empty items array.';

/** Gemini responseSchema (OpenAPI subset). Mirrors `foodCandidatesSchema`. */
export const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          label: { type: 'STRING' },
          portionG: {
            type: 'OBJECT',
            properties: { lo: { type: 'NUMBER' }, hi: { type: 'NUMBER' } },
            required: ['lo', 'hi'],
          },
          confidence: { type: 'NUMBER' },
        },
        required: ['label', 'portionG', 'confidence'],
      },
    },
  },
  required: ['items'],
} as const;

export interface VisionDeps {
  env: Record<string, string | undefined>;
  /** Calls the model and returns its text. Injectable so tests never reach the network. */
  generate: (request: GenerateContentParameters) => Promise<string>;
  limiter: RateLimiter;
  sleep: (ms: number) => Promise<void>;
  random: () => number;
  /** Usage-cap counters. Injectable so tests never touch Blobs. */
  capStore: CapStore;
  /** Clock in epoch ms, for the UTC day and month cap windows. */
  now: () => number;
}

class UpstreamError extends Error {
  constructor() {
    super('upstream failed');
  }
}

/** A 4xx other than 429 will not change on retry. Timeouts, network errors, 5xx and 429 may. */
function isRetryable(e: unknown): boolean {
  const status = (e as { status?: unknown } | null)?.status;
  return typeof status !== 'number' || status >= 500 || status === 429;
}

function base64Bytes(b64: string): number {
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - pad;
}

async function callGemini(deps: VisionDeps, image: string, mimeType: string): Promise<string> {
  const request: GenerateContentParameters = {
    model: resolveModel(deps.env),
    contents: [
      { role: 'user', parts: [{ text: PROMPT }, { inlineData: { mimeType, data: image } }] },
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: GEMINI_RESPONSE_SCHEMA as unknown as Record<string, unknown>,
      temperature: 0.2,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      httpOptions: { timeout: UPSTREAM_TIMEOUT_MS },
      abortSignal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    },
  };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await deps.generate(request);
    } catch (e) {
      if (attempt === 1 || !isRetryable(e)) throw new UpstreamError();
      await deps.sleep(200 + Math.floor(deps.random() * 300));
    }
  }
  throw new UpstreamError();
}

function parseCandidates(raw: string): FoodCandidate[] | null {
  try {
    return sanitizeCandidates(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function handleVision(req: Request, deps: VisionDeps): Promise<Response> {
  if (req.method !== 'POST') {
    return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use POST with a JSON body.');
  }
  if (!readApiKey(deps.env, 'GEMINI_API_KEY')) {
    console.error('vision: GEMINI_API_KEY is not set');
    return errorResponse(
      503,
      'NOT_CONFIGURED',
      'Photo reading is not set up on this server. Try Demo Mode, or add the meal by hand.',
    );
  }
  const wait = deps.limiter.take(clientIp(req));
  if (wait > 0) {
    return errorResponse(429, 'RATE_LIMITED', 'The spirits need a short rest.', wait);
  }

  const maxChars = Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 1024;
  const declared = Number(req.headers.get('content-length') ?? 0);
  if (declared > maxChars) return errorResponse(413, 'TOO_LARGE', 'That photo is too large.');
  const text = await req.text();
  if (text.length > maxChars) return errorResponse(413, 'TOO_LARGE', 'That photo is too large.');

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(text);
  } catch {
    return errorResponse(400, 'BAD_REQUEST', 'Body must be JSON with image and mimeType.');
  }
  const request = visionRequestSchema.safeParse(parsedBody);
  if (!request.success) {
    return errorResponse(400, 'BAD_REQUEST', 'Body must be JSON with image and mimeType.');
  }
  const { image, mimeType } = request.data;
  if (base64Bytes(image) > MAX_IMAGE_BYTES) {
    return errorResponse(413, 'TOO_LARGE', 'That photo is too large.');
  }

  // Reserve a slot before the paid call. Fail closed: any store problem means no Gemini call.
  // The test-only override header can only lower the limits (see lib/caps.ts).
  const limits = applyOverride(resolveCaps(deps.env), req.headers.get(CAP_OVERRIDE_HEADER));
  let reservation;
  try {
    reservation = await reserve(deps.capStore, clientIp(req), deps.now(), limits);
  } catch (e) {
    console.error('vision: cap store unavailable', e instanceof Error ? e.name : 'error');
    return errorResponse(
      503,
      'CAP_UNAVAILABLE',
      'Boo cannot count the photos right now, so the reader is resting. Add the meal by hand, or try Demo Mode.',
    );
  }
  if (!reservation.ok) {
    return errorResponse(
      429,
      'DAILY_LIMIT',
      'Boo has read all the photos for now. Add the meal by hand, or try Demo Mode.',
      reservation.retryAfter,
    );
  }

  for (let schemaAttempt = 0; schemaAttempt < 2; schemaAttempt++) {
    let raw: string;
    try {
      raw = await callGemini(deps, image, mimeType);
    } catch {
      return errorResponse(502, 'VISION_UPSTREAM', 'The photo reader is not answering right now.');
    }
    const items = parseCandidates(raw); // non-JSON text counts as a schema failure
    if (items) {
      if (items.length === 0) {
        return errorResponse(422, 'NO_FOOD', "The spirits couldn't find food in this photo.");
      }
      return json({ items });
    }
  }
  return errorResponse(502, 'VISION_SCHEMA', "The spirits couldn't read this plate.");
}

const defaultDeps: VisionDeps = {
  env: runtimeEnv(),
  generate: async (request) => {
    // No-arg client: the SDK reads GEMINI_API_KEY and GOOGLE_GEMINI_BASE_URL from process.env,
    // which the Netlify AI Gateway sets at runtime.
    const response = await new GoogleGenAI({}).models.generateContent(request);
    return response.text ?? '';
  },
  limiter: createRateLimiter({ ...RATE_LIMIT, now: Date.now }),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  random: Math.random,
  capStore: createBlobsCapStore(),
  now: Date.now,
};

export default (req: Request): Promise<Response> => handleVision(req, defaultDeps);
