import { describe, expect, it } from 'vitest';
import { extractProtein, handleFdc, type FdcDeps } from '../../netlify/functions/fdc';
import { createRateLimiter } from '../../netlify/functions/lib/rate-limit';
import { fixture, jsonRes, queueFetch } from '../support/http';

const FAKE_KEY = 'fake-key';

function deps(fetchFn: typeof fetch, over: Partial<FdcDeps> = {}): FdcDeps {
  return {
    env: { FDC_API_KEY: FAKE_KEY },
    fetch: fetchFn,
    limiter: createRateLimiter({ max: 20, windowMs: 600_000, now: () => 0 }),
    now: () => 0,
    cache: new Map(),
    ...over,
  };
}
const get = (q: string, ip = '1.1.1.1') =>
  new Request(`http://x/api/fdc?q=${encodeURIComponent(q)}`, {
    headers: { 'x-nf-client-connection-ip': ip },
  });
const code = async (r: Response) => ((await r.json()) as { error: { code: string } }).error.code;

describe('fdc function contract', () => {
  it('returns protein (nutrient 203) per 100 g, preferred types first, branded after', async () => {
    const f = queueFetch(
      jsonRes(fixture('fdc/search-preferred.json')),
      jsonRes(fixture('fdc/search-branded.json')),
    );
    const res = await handleFdc(get('egg'), deps(f.fn));
    expect(res.status).toBe(200);
    const { matches } = (await res.json()) as { matches: unknown[] };
    expect(matches).toEqual([
      {
        fdcId: 173424,
        description: 'Egg, whole, cooked, hard-boiled',
        dataType: 'SR Legacy',
        proteinPer100g: 12.58,
      },
      {
        fdcId: 170903,
        description: 'Yogurt, Greek, plain, nonfat',
        dataType: 'SR Legacy',
        proteinPer100g: 10.19,
      },
      {
        fdcId: 999002,
        description: 'Plain skyr, generic branded record',
        dataType: 'Branded',
        proteinPer100g: 11,
      },
    ]);
    expect(f.calls).toHaveLength(2);
    const first = new URL(f.calls[0].url);
    expect(first.searchParams.get('dataType')).toBe('Foundation,SR Legacy,Survey (FNDDS)');
    expect(first.searchParams.get('query')).toBe('egg');
    expect(new URL(f.calls[1].url).searchParams.get('dataType')).toBe('Branded');
  });

  it('keeps the key in a header, never in the URL or the response (4.5)', async () => {
    const f = queueFetch(
      jsonRes(fixture('fdc/search-preferred.json')),
      jsonRes(fixture('fdc/search-empty.json')),
    );
    const res = await handleFdc(get('egg'), deps(f.fn));
    expect(await res.text()).not.toContain(FAKE_KEY);
    for (const c of f.calls) {
      expect(c.url).not.toContain(FAKE_KEY);
      expect((c.init?.headers as Record<string, string>)['x-api-key']).toBe(FAKE_KEY);
    }
  });

  it('caps results at 5 and skips the branded call when five preferred matches exist', async () => {
    const foods = Array.from({ length: 5 }, (_, i) => ({
      fdcId: 500 + i,
      description: `Food ${i}`,
      dataType: 'SR Legacy',
      foodNutrients: [{ nutrientNumber: '203', value: i }],
    }));
    const f = queueFetch(jsonRes({ foods }));
    const res = await handleFdc(get('food'), deps(f.fn));
    expect(((await res.json()) as { matches: unknown[] }).matches).toHaveLength(5);
    expect(f.calls).toHaveLength(1);
  });

  it('returns an empty list when nothing matches (4.1)', async () => {
    const f = queueFetch(
      jsonRes(fixture('fdc/search-empty.json')),
      jsonRes(fixture('fdc/search-empty.json')),
    );
    const res = await handleFdc(get('zzzz'), deps(f.fn));
    expect(await res.json()).toEqual({ matches: [] });
  });

  it('serves the cached response within 24 h and refetches after (4.6)', async () => {
    let t = 1000;
    const f = queueFetch(
      jsonRes(fixture('fdc/search-preferred.json')),
      jsonRes(fixture('fdc/search-empty.json')),
      jsonRes(fixture('fdc/search-preferred.json')),
      jsonRes(fixture('fdc/search-empty.json')),
    );
    const d = deps(f.fn, { now: () => t });
    const a = await handleFdc(get('Egg'), d);
    expect(a.headers.get('x-cache')).toBe('MISS');
    expect(f.calls).toHaveLength(2);
    t += 24 * 3600_000 - 1;
    const b = await handleFdc(get('  egg '), d);
    expect(b.headers.get('x-cache')).toBe('HIT');
    expect(f.calls).toHaveLength(2);
    expect(await b.json()).toEqual(await a.json());
    t += 2;
    const c = await handleFdc(get('egg'), d);
    expect(c.headers.get('x-cache')).toBe('MISS');
    expect(f.calls).toHaveLength(4);
  });

  it('does not cache upstream failures', async () => {
    const cache = new Map();
    const f = queueFetch(jsonRes({}, 500));
    const res = await handleFdc(get('egg'), deps(f.fn, { cache }));
    expect(res.status).toBe(502);
    expect(await code(res)).toBe('FDC_UPSTREAM');
    expect(cache.size).toBe(0);
  });

  it('returns NOT_CONFIGURED without upstream calls when the key is absent', async () => {
    const f = queueFetch();
    const res = await handleFdc(get('egg'), deps(f.fn, { env: {} }));
    expect(res.status).toBe(503);
    expect(await code(res)).toBe('NOT_CONFIGURED');
    expect(f.calls).toHaveLength(0);
  });

  it.each([
    ['empty', { FDC_API_KEY: '' }],
    ['whitespace-only', { FDC_API_KEY: '   ' }],
    ['literal undefined', { FDC_API_KEY: 'undefined' }],
    ['placeholder', { FDC_API_KEY: 'your_key_here' }],
  ])('returns NOT_CONFIGURED with no upstream call for a %s key', async (_n, env) => {
    const f = queueFetch();
    const res = await handleFdc(get('egg'), deps(f.fn, { env }));
    expect(res.status).toBe(503);
    expect(await code(res)).toBe('NOT_CONFIGURED');
    expect(f.calls).toHaveLength(0);
  });

  it('validates method and q', async () => {
    const f = queueFetch();
    expect(
      (await handleFdc(new Request('http://x/api/fdc', { method: 'POST' }), deps(f.fn))).status,
    ).toBe(405);
    expect((await handleFdc(get(''), deps(f.fn))).status).toBe(400);
    expect((await handleFdc(get('a'.repeat(101)), deps(f.fn))).status).toBe(400);
    expect(f.calls).toHaveLength(0);
  });

  it('limits each IP to 20 requests per 10 minutes with a retry hint (12.2)', async () => {
    const f = queueFetch();
    const d = deps(f.fn);
    d.cache.set('egg', { at: 0, matches: [] });
    for (let i = 0; i < 20; i++) expect((await handleFdc(get('egg'), d)).status).toBe(200);
    const limited = await handleFdc(get('egg'), d);
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('extractProtein reads nutrient number 203 or id 1003 and ignores others', () => {
    expect(
      extractProtein([
        { nutrientNumber: '208', value: 99 },
        { nutrientNumber: '203', value: 4.5 },
      ]),
    ).toBe(4.5);
    expect(extractProtein([{ nutrientId: 1003, value: 7 }])).toBe(7);
    expect(extractProtein([{ nutrientNumber: '208', value: 99 }])).toBeNull();
    expect(extractProtein([{ nutrientNumber: 203 }])).toBeNull();
  });
});
