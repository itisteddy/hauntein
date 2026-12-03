import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  applyOverride,
  capKeys,
  createMemoryCapStore,
  DEFAULT_CAPS,
  HARD_MAX_CAP,
  MAX_ATTEMPTS,
  reserve,
  resolveCaps,
  type CapLimits,
  type CapStore,
} from '../../netlify/functions/lib/caps';

const T = Date.UTC(2026, 0, 15, 12);
const L: CapLimits = { ip: 3, day: 50, month: 300 };
const allowed = async (s: CapStore, ip: string, now: number, limits = L) =>
  (await reserve(s, ip, now, limits)).ok;

describe('cap counters', () => {
  it('enforces the per-IP cap', async () => {
    const s = createMemoryCapStore();
    const r = [];
    for (let i = 0; i < 5; i++) r.push(await allowed(s, '1.1.1.1', T));
    expect(r).toEqual([true, true, true, false, false]);
  });

  it('separates per-IP counts but shares the global daily count', async () => {
    const s = createMemoryCapStore();
    const limits = { ip: 2, day: 3, month: 300 };
    expect(await allowed(s, 'a', T, limits)).toBe(true);
    expect(await allowed(s, 'a', T, limits)).toBe(true);
    expect(await allowed(s, 'a', T, limits)).toBe(false);
    expect(await allowed(s, 'b', T, limits)).toBe(true);
    expect(await allowed(s, 'c', T, limits)).toBe(false); // global day is at 3
  });

  it('enforces the monthly cap and reports the next month start', async () => {
    const s = createMemoryCapStore();
    const limits = { ip: 100, day: 100, month: 2 };
    await reserve(s, 'a', T, limits);
    await reserve(s, 'b', T, limits);
    const r = await reserve(s, 'c', T, limits);
    expect(r).toEqual({ ok: false, retryAfter: Math.ceil((Date.UTC(2026, 1, 1) - T) / 1000) });
  });

  it('resets on UTC day rollover, around 00:00 UTC', async () => {
    const s = createMemoryCapStore();
    const before = Date.UTC(2026, 0, 15, 23, 59, 59);
    const after = Date.UTC(2026, 0, 16, 0, 0, 0);
    for (let i = 0; i < 3; i++) await allowed(s, 'a', before);
    expect(await allowed(s, 'a', before)).toBe(false);
    const denied = await reserve(s, 'a', before, L);
    expect(denied).toEqual({ ok: false, retryAfter: 1 });
    expect(await allowed(s, 'a', after)).toBe(true);
  });

  it('resets on UTC month rollover but not on day rollover', async () => {
    const s = createMemoryCapStore();
    const limits = { ip: 100, day: 100, month: 2 };
    const jan31 = Date.UTC(2026, 0, 31, 23, 59, 59);
    await allowed(s, 'a', jan31, limits);
    await allowed(s, 'a', jan31, limits);
    expect(await allowed(s, 'a', Date.UTC(2026, 0, 31, 23, 59, 59), limits)).toBe(false);
    expect(await allowed(s, 'a', Date.UTC(2026, 1, 1, 0, 0, 0), limits)).toBe(true);
  });

  it('refunds earlier counters when a later one denies', async () => {
    const s = createMemoryCapStore();
    const limits = { ip: 5, day: 0, month: 5 };
    expect(await allowed(s, 'a', T, limits)).toBe(false);
    for (const e of s.data.values()) expect(e.count).toBe(0);
  });

  it('never exceeds a cap under parallel takes', async () => {
    const s = createMemoryCapStore();
    const limits = { ip: 100, day: 4, month: 100 };
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        reserve(s, `ip${i}`, T, limits).catch(() => ({ ok: false })),
      ),
    );
    const okCount = results.filter((r) => r.ok).length;
    expect(okCount).toBeLessThanOrEqual(4);
    expect(s.data.get(capKeys('x', T).day)!.count).toBe(okCount);
  });

  it('retries after an ETag conflict and counts exactly once', async () => {
    const inner = createMemoryCapStore();
    let injected = 0;
    const store: CapStore = {
      get: (k) => inner.get(k),
      async set(k, c, e) {
        if (injected++ < 2) {
          // A rival writer bumps the counter first, so this write conflicts.
          const cur = await inner.get(k);
          await inner.set(k, (cur?.count ?? 0) + 1, cur?.etag ?? null);
        }
        return inner.set(k, c, e);
      },
    };
    expect(await allowed(store, 'a', T)).toBe(true);
    expect(inner.data.get(capKeys('a', T).ip)!.count).toBe(3);
  });

  it('throws when retries are exhausted', async () => {
    const store: CapStore = { get: async () => ({ count: 0, etag: 'e' }), set: async () => false };
    let gets = 0;
    const counting: CapStore = { ...store, get: async () => (gets++, { count: 0, etag: 'e' }) };
    await expect(reserve(counting, 'a', T, L)).rejects.toThrow();
    expect(gets).toBe(MAX_ATTEMPTS);
  });

  it('never stores a raw IP in a key', async () => {
    const s = createMemoryCapStore();
    await reserve(s, '203.0.113.77', T, L);
    for (const k of s.data.keys()) expect(k).not.toContain('203.0.113.77');
    expect(capKeys('203.0.113.77', T).ip).toMatch(/^ip\/2026-01-15\/[0-9a-f]{24}$/);
  });

  it('allows exactly min(N, C) takes (property)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 30 }),
        fc.integer({ min: 0, max: 30 }),
        async (n, c) => {
          const s = createMemoryCapStore();
          let ok = 0;
          for (let i = 0; i < n; i++)
            if (await allowed(s, 'a', T, { ip: c, day: 1000, month: 1000 })) ok++;
          expect(ok).toBe(Math.min(n, c));
        },
      ),
    );
  });
});

describe('cap configuration', () => {
  it('defaults are 3 per IP, 50 per day and 300 per month', () => {
    expect(DEFAULT_CAPS).toEqual({ ip: 3, day: 50, month: 300 });
    expect(resolveCaps({})).toEqual({ ip: 3, day: 50, month: 300 });
  });
  it('env overrides the daily default', () => {
    expect(resolveCaps({ VISION_DAILY_CAP: '20' })).toEqual({ ip: 3, day: 20, month: 300 });
  });
  it('uses defaults for missing, invalid or negative env values', () => {
    for (const v of [undefined, '', 'abc', '-1', '1.5', '3e2', ' ']) {
      expect(
        resolveCaps({ VISION_IP_DAILY_CAP: v, VISION_DAILY_CAP: v, VISION_MONTHLY_CAP: v }),
      ).toEqual(L);
    }
  });
  it('accepts valid values including 0 and clamps to the hard maximum', () => {
    expect(
      resolveCaps({
        VISION_IP_DAILY_CAP: '0',
        VISION_DAILY_CAP: ' 7 ',
        VISION_MONTHLY_CAP: '99999',
      }),
    ).toEqual({
      ip: 0,
      day: 7,
      month: HARD_MAX_CAP,
    });
  });
  it('the override only lowers', () => {
    expect(applyOverride(L, '1')).toEqual({ ip: 1, day: 1, month: 1 });
    expect(applyOverride(L, '0')).toEqual({ ip: 0, day: 0, month: 0 });
    expect(applyOverride(L, '500')).toEqual(L);
    for (const bad of [null, '', 'x', '-2', '1.5']) expect(applyOverride(L, bad)).toEqual(L);
  });
});
