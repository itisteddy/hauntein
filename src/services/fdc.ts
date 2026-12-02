import { curatedEntries } from '../data/curated';
import { apiErrorSchema, fdcResponseSchema, type FdcMatch } from './contracts';
import { ServiceError } from './errors';
import { isDemoMode } from './mode';
import type { ServiceOptions } from './vision';

const LRU_MAX = 50;
const lru = new Map<string, FdcMatch[]>();

/** Clear the in-memory cache (tests). */
export function clearFdcCache(): void {
  lru.clear();
}

function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((t) => t.length > 2);
}

/**
 * Demo Mode lookup. Uses the bundled curated list (unverified numbers, see docs/kiro-log.md)
 * so Demo Mode never calls /api/fdc. Entries without an FDC id are skipped.
 */
export function demoSearch(q: string): FdcMatch[] {
  const want = tokens(q);
  if (want.length === 0) return [];
  return curatedEntries
    .filter((e) => e.fdcId !== null)
    .map((e) => {
      const have = new Set(tokens(e.name));
      return { e, score: want.filter((t) => have.has(t)).length };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.e.id.localeCompare(b.e.id))
    .slice(0, 5)
    .map(({ e }) => ({
      fdcId: e.fdcId as number,
      description: e.name,
      dataType: e.dataType ?? 'Unknown',
      proteinPer100g: e.proteinPer100g,
    }));
}

/**
 * Search USDA FoodData Central through /api/fdc (up to 5 matches). In Demo Mode no request is made.
 * An empty list means no match; the UI should offer manual search.
 */
export async function searchFoods(q: string, opts: ServiceOptions = {}): Promise<FdcMatch[]> {
  const query = q.trim().replace(/\s+/g, ' ');
  if (query.length === 0) return [];
  if (opts.demo ?? isDemoMode()) return demoSearch(query);

  const key = query.toLowerCase();
  const cached = lru.get(key);
  if (cached) {
    lru.delete(key);
    lru.set(key, cached);
    return cached;
  }

  const doFetch = opts.fetch ?? fetch;
  let res: Response;
  try {
    res = await doFetch(`/api/fdc?q=${encodeURIComponent(query)}`);
  } catch {
    throw new ServiceError('NETWORK');
  }
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new ServiceError('UNAVAILABLE');
  }
  if (!res.ok) {
    const err = apiErrorSchema.safeParse(body);
    if (err.success) throw new ServiceError(err.data.error.code, err.data.error.retryAfter);
    throw new ServiceError('UNAVAILABLE');
  }
  const parsed = fdcResponseSchema.safeParse(body);
  if (!parsed.success) throw new ServiceError('UNAVAILABLE');

  lru.set(key, parsed.data.matches);
  if (lru.size > LRU_MAX) lru.delete(lru.keys().next().value as string);
  return parsed.data.matches;
}
