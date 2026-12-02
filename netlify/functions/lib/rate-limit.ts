export interface RateLimiter {
  /** Returns 0 when the request is allowed, otherwise the seconds until a retry may succeed. */
  take(key: string): number;
}

/**
 * In-memory token bucket per key. Best effort: each function instance keeps its own state.
 * `max` tokens refill evenly across `windowMs`.
 */
export function createRateLimiter(opts: {
  max: number;
  windowMs: number;
  now: () => number;
}): RateLimiter {
  const { max, windowMs, now } = opts;
  const refillPerMs = max / windowMs;
  const buckets = new Map<string, { tokens: number; at: number }>();
  return {
    take(key) {
      const t = now();
      const b = buckets.get(key) ?? { tokens: max, at: t };
      b.tokens = Math.min(max, b.tokens + (t - b.at) * refillPerMs);
      b.at = t;
      let wait = 0;
      if (b.tokens >= 1) b.tokens -= 1;
      else wait = Math.ceil((1 - b.tokens) / refillPerMs / 1000);
      buckets.set(key, b);
      if (buckets.size > 5000) {
        for (const [k, v] of buckets) if (t - v.at > windowMs) buckets.delete(k);
      }
      return wait;
    },
  };
}
