import {
  MAX_IMAGE_BYTES,
  type FoodCandidate,
  RATE_LIMIT,
  sanitizeCandidates,
  visionRequestSchema,
} from '../../src/services/contracts';
import { readApiKey, runtimeEnv } from './lib/env';
import { clientIp, errorResponse, json } from './lib/http';
import { createRateLimiter, type RateLimiter } from './lib/rate-limit';

/** Spec names `gemini-3.8-flash` or the current documented flash model. Not verifiable offline. */
export const GEMINI_MODEL = 'gemini-3.8-flash';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const UPSTREAM_TIMEOUT_MS = 8000;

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
  fetch: typeof fetch;
  limiter: RateLimiter;
  sleep: (ms: number) => Promise<void>;
  random: () => number;
}

class UpstreamError extends Error {
  constructor(readonly retryable: boolean) {
    super('upstream failed');
  }
}

function base64Bytes(b64: string): number {
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - pad;
}

async function callGemini(
  deps: VisionDeps,
  key: string,
  image: string,
  mimeType: string,
): Promise<string> {
  const body = JSON.stringify({
    contents: [
      { parts: [{ text: PROMPT }, { inline_data: { mime_type: mimeType, data: image } }] },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: GEMINI_RESPONSE_SCHEMA,
      temperature: 0.2,
    },
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await deps.fetch(`${GEMINI_URL}/${GEMINI_MODEL}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body,
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
      if (!res.ok) throw new UpstreamError(res.status >= 500 || res.status === 429);
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    } catch (e) {
      // Timeouts and network errors are retryable; 4xx other than 429 are not.
      const retryable = e instanceof UpstreamError ? e.retryable : true;
      if (attempt === 1 || !retryable) throw new UpstreamError(false);
      await deps.sleep(200 + Math.floor(deps.random() * 300));
    }
  }
  throw new UpstreamError(false);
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
  const key = readApiKey(deps.env, 'GEMINI_API_KEY');
  if (!key) {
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

  for (let schemaAttempt = 0; schemaAttempt < 2; schemaAttempt++) {
    let raw: string;
    try {
      raw = await callGemini(deps, key, image, mimeType);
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
  fetch: (...a) => fetch(...a),
  limiter: createRateLimiter({ ...RATE_LIMIT, now: Date.now }),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  random: Math.random,
};

export default (req: Request): Promise<Response> => handleVision(req, defaultDeps);
