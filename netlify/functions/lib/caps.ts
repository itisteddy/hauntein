import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';

/**
 * Hard, fail-closed usage caps for /api/vision, kept in Netlify Blobs so they hold across
 * function instances. Three counters: per client per UTC day, global per UTC day, global per
 * UTC month. Keys carry the UTC date or month, so a new period starts a fresh counter.
 */

export const HARD_MAX_CAP = 1000;
export const DEFAULT_CAPS = { ip: 3, day: 50, month: 300 } as const;
export const MAX_ATTEMPTS = 6;
const STORE_TIMEOUT_MS = 2500;

export interface CapLimits {
  ip: number;
  day: number;
  month: number;
}

/** A stored counter and the ETag that a conditional write must present. */
export interface CapEntry {
  count: number;
  etag: string;
}

/** Minimal storage surface. Conditional writes make increments atomic. */
export interface CapStore {
  get(key: string): Promise<CapEntry | null>;
  /** With `etag`, write only if the stored ETag still matches. With null, write only if the key is new. Returns false on conflict. */
  set(key: string, count: number, etag: string | null): Promise<boolean>;
}

/** The store failed, timed out, is not configured, or kept conflicting. Callers must not allow the request. */
export class CapUnavailableError extends Error {
  constructor(message = 'cap store unavailable') {
    super(message);
    this.name = 'CapUnavailableError';
  }
}

function parseNonNegativeInt(v: string | undefined): number | null {
  const s = v?.trim();
  if (!s || !/^\d{1,9}$/.test(s)) return null;
  return Number(s);
}

/** Env overrides: non-negative integers only, else the default. Never above HARD_MAX_CAP. */
export function resolveCaps(env: Record<string, string | undefined>): CapLimits {
  const pick = (name: string, fallback: number) => {
    const n = parseNonNegativeInt(env[name]);
    return Math.min(n ?? fallback, HARD_MAX_CAP);
  };
  return {
    ip: pick('VISION_IP_DAILY_CAP', DEFAULT_CAPS.ip),
    day: pick('VISION_DAILY_CAP', DEFAULT_CAPS.day),
    month: pick('VISION_MONTHLY_CAP', DEFAULT_CAPS.month),
  };
}

/**
 * TEST ONLY. Optional request header `x-hauntein-cap-override: <non-negative int>`. The effective
 * limit of each counter becomes min(configured, override), so it can only make a request stricter.
 * 0 means always denied. Malformed values are ignored.
 */
export const CAP_OVERRIDE_HEADER = 'x-hauntein-cap-override';

export function applyOverride(limits: CapLimits, header: string | null): CapLimits {
  const n = parseNonNegativeInt(header ?? undefined);
  if (n === null) return limits;
  return {
    ip: Math.min(limits.ip, n),
    day: Math.min(limits.day, n),
    month: Math.min(limits.month, n),
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

export function capKeys(ip: string, nowMs: number) {
  const d = new Date(nowMs);
  const month = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
  const day = `${month}-${pad(d.getUTCDate())}`;
  const hash = createHash('sha256').update(ip).digest('hex').slice(0, 24);
  return { ip: `ip/${day}/${hash}`, day: `day/${day}`, month: `month/${month}` };
}

/** Seconds until the next UTC midnight (at least 1). */
export function secondsToNextUtcDay(nowMs: number): number {
  const d = new Date(nowMs);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  return Math.max(1, Math.ceil((next - nowMs) / 1000));
}

/** Seconds until the first instant of the next UTC month (at least 1). */
export function secondsToNextUtcMonth(nowMs: number): number {
  const d = new Date(nowMs);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
  return Math.max(1, Math.ceil((next - nowMs) / 1000));
}

/** Add `delta` to a counter unless that would pass `limit`. Returns whether it was applied. */
async function adjust(
  store: CapStore,
  key: string,
  delta: 1 | -1,
  limit: number,
): Promise<boolean> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const cur = await store.get(key);
    const count = cur?.count ?? 0;
    if (delta === 1 && count >= limit) return false;
    if (delta === -1 && count <= 0) return true;
    if (await store.set(key, count + delta, cur?.etag ?? null)) return true;
  }
  throw new CapUnavailableError('cap retries exhausted');
}

export type Reservation = { ok: true } | { ok: false; retryAfter: number };

/**
 * Reserve one photo read. Order: IP, month, day. If a later counter denies, earlier ones are
 * refunded best effort (a failed refund only makes the cap stricter). Throws CapUnavailableError
 * when the store fails or conflicts persist; the caller must then refuse the request.
 */
export async function reserve(
  store: CapStore,
  ip: string,
  nowMs: number,
  limits: CapLimits,
): Promise<Reservation> {
  const keys = capKeys(ip, nowMs);
  const taken: string[] = [];
  const refund = async () => {
    for (const k of taken) {
      try {
        await adjust(store, k, -1, 0);
      } catch {
        /* stricter, never looser */
      }
    }
  };
  const steps: { key: string; limit: number; retryAfter: number }[] = [
    { key: keys.ip, limit: limits.ip, retryAfter: secondsToNextUtcDay(nowMs) },
    { key: keys.month, limit: limits.month, retryAfter: secondsToNextUtcMonth(nowMs) },
    { key: keys.day, limit: limits.day, retryAfter: secondsToNextUtcDay(nowMs) },
  ];
  for (const s of steps) {
    let ok: boolean;
    try {
      ok = await adjust(store, s.key, 1, s.limit);
    } catch (e) {
      await refund();
      throw e instanceof CapUnavailableError ? e : new CapUnavailableError();
    }
    if (!ok) {
      await refund();
      return { ok: false, retryAfter: s.retryAfter };
    }
    taken.push(s.key);
  }
  return { ok: true };
}

/** In-memory store with real ETag semantics. For tests. */
export function createMemoryCapStore(): CapStore & { data: Map<string, CapEntry> } {
  const data = new Map<string, CapEntry>();
  let version = 0;
  return {
    data,
    async get(key) {
      const e = data.get(key);
      return e ? { ...e } : null;
    },
    async set(key, count, etag) {
      const e = data.get(key);
      if (etag === null ? e !== undefined : e?.etag !== etag) return false;
      data.set(key, { count, etag: `v${++version}` });
      return true;
    },
  };
}

function withTimeout<T>(p: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new CapUnavailableError('cap store timed out')),
      STORE_TIMEOUT_MS,
    );
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

/** Production adapter over Netlify Blobs (strong consistency). The store is opened lazily so a missing Blobs setup fails inside the request, closed. */
export function createBlobsCapStore(name = 'vision-caps'): CapStore {
  let store: ReturnType<typeof getStore> | undefined;
  const open = () => (store ??= getStore({ name, consistency: 'strong' }));
  return {
    async get(key) {
      try {
        const r = await withTimeout(
          open().getWithMetadata(key, { type: 'json', consistency: 'strong' }),
        );
        if (!r) return null;
        const count = (r.data as { count?: unknown } | null)?.count;
        if (typeof count !== 'number' || !Number.isInteger(count) || count < 0 || !r.etag) {
          throw new CapUnavailableError('unreadable counter');
        }
        return { count, etag: r.etag };
      } catch (e) {
        throw e instanceof CapUnavailableError ? e : new CapUnavailableError();
      }
    },
    async set(key, count, etag) {
      try {
        const res = await withTimeout(
          open().setJSON(
            key,
            { count },
            etag === null ? { onlyIfNew: true } : { onlyIfMatch: etag },
          ),
        );
        return res.modified;
      } catch (e) {
        throw e instanceof CapUnavailableError ? e : new CapUnavailableError();
      }
    },
  };
}
