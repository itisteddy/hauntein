import { z } from 'zod';
import { RATE_LIMIT, type FdcMatch } from '../../src/services/contracts';
import { readApiKey, runtimeEnv } from './lib/env';
import { clientIp, errorResponse, json } from './lib/http';
import { createRateLimiter, type RateLimiter } from './lib/rate-limit';

const FDC_SEARCH_URL = 'https://api.nal.usda.gov/fdc/v1/foods/search';
const PREFERRED_TYPES = 'Foundation,SR Legacy,Survey (FNDDS)';
const BRANDED_TYPE = 'Branded';
const MAX_MATCHES = 5;
const MAX_QUERY_CHARS = 100;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;
const UPSTREAM_TIMEOUT_MS = 8000;
/** USDA nutrient number for Protein (nutrient id 1003). */
const PROTEIN_NUMBER = '203';
const PROTEIN_ID = 1003;

const searchResponseSchema = z.object({
  foods: z
    .array(
      z.object({
        fdcId: z.number().int().positive(),
        description: z.string(),
        dataType: z.string().optional(),
        foodNutrients: z
          .array(
            z.object({
              nutrientId: z.number().optional(),
              nutrientNumber: z.union([z.string(), z.number()]).optional(),
              value: z.number().optional(),
            }),
          )
          .default([]),
      }),
    )
    .default([]),
});

/** Protein in g per 100 g from a search result, or null when the food has no protein value. */
export function extractProtein(
  nutrients: { nutrientId?: number; nutrientNumber?: string | number; value?: number }[],
): number | null {
  const n = nutrients.find(
    (x) => String(x.nutrientNumber) === PROTEIN_NUMBER || x.nutrientId === PROTEIN_ID,
  );
  return n?.value !== undefined && Number.isFinite(n.value) && n.value >= 0 ? n.value : null;
}

export interface FdcDeps {
  env: Record<string, string | undefined>;
  fetch: typeof fetch;
  limiter: RateLimiter;
  now: () => number;
  cache: Map<string, { at: number; matches: FdcMatch[] }>;
}

async function search(
  deps: FdcDeps,
  key: string,
  q: string,
  dataType: string,
  pageSize: number,
): Promise<FdcMatch[]> {
  const url = new URL(FDC_SEARCH_URL);
  url.searchParams.set('query', q);
  url.searchParams.set('dataType', dataType);
  url.searchParams.set('pageSize', String(pageSize));
  const res = await deps.fetch(url, {
    headers: { 'x-api-key': key },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`FDC status ${res.status}`);
  const parsed = searchResponseSchema.parse(await res.json());
  const out: FdcMatch[] = [];
  for (const f of parsed.foods) {
    const protein = extractProtein(f.foodNutrients);
    if (protein === null) continue;
    out.push({
      fdcId: f.fdcId,
      description: f.description,
      dataType: f.dataType ?? 'Unknown',
      proteinPer100g: protein,
    });
  }
  return out;
}

export async function handleFdc(req: Request, deps: FdcDeps): Promise<Response> {
  if (req.method !== 'GET') {
    return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use GET with a q parameter.');
  }
  const key = readApiKey(deps.env, 'FDC_API_KEY');
  if (!key) {
    console.error('fdc: FDC_API_KEY is not set');
    return errorResponse(
      503,
      'NOT_CONFIGURED',
      'Food lookup is not set up on this server. Try Demo Mode, or enter protein by hand.',
    );
  }
  const wait = deps.limiter.take(clientIp(req));
  if (wait > 0) return errorResponse(429, 'RATE_LIMITED', 'The spirits need a short rest.', wait);

  const q = (new URL(req.url).searchParams.get('q') ?? '').trim().replace(/\s+/g, ' ');
  if (q.length === 0 || q.length > MAX_QUERY_CHARS) {
    return errorResponse(400, 'BAD_REQUEST', `q must be 1–${MAX_QUERY_CHARS} characters.`);
  }

  const cacheKey = q.toLowerCase();
  const hit = deps.cache.get(cacheKey);
  const t = deps.now();
  if (hit && t - hit.at < CACHE_TTL_MS) {
    return json({ matches: hit.matches }, 200, { 'x-cache': 'HIT' });
  }

  let matches: FdcMatch[];
  try {
    matches = await search(deps, key, q, PREFERRED_TYPES, MAX_MATCHES);
    if (matches.length < MAX_MATCHES) {
      const branded = await search(deps, key, q, BRANDED_TYPE, MAX_MATCHES - matches.length);
      const seen = new Set(matches.map((m) => m.fdcId));
      matches = [...matches, ...branded.filter((m) => !seen.has(m.fdcId))].slice(0, MAX_MATCHES);
    }
  } catch {
    return errorResponse(502, 'FDC_UPSTREAM', 'The food records are not answering right now.');
  }

  if (deps.cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = deps.cache.keys().next().value;
    if (oldest !== undefined) deps.cache.delete(oldest);
  }
  deps.cache.set(cacheKey, { at: t, matches });
  return json({ matches }, 200, { 'x-cache': 'MISS' });
}

const defaultDeps: FdcDeps = {
  env: runtimeEnv(),
  fetch: (...a) => fetch(...a),
  limiter: createRateLimiter({ ...RATE_LIMIT, now: Date.now }),
  now: Date.now,
  cache: new Map(),
};

export default (req: Request): Promise<Response> => handleFdc(req, defaultDeps);
