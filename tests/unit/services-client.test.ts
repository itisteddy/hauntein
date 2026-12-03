import { MAX_IMAGE_BYTES } from '../../src/services/contracts';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearFdcCache, demoSearch, searchFoods } from '../../src/services/fdc';
import { ServiceError } from '../../src/services/errors';
import { isDemoMode } from '../../src/services/mode';
import { analyzeMeal } from '../../src/services/vision';
import { jsonRes, queueFetch } from '../support/http';

const blob = (size = 100, type = 'image/jpeg') => new Blob([new Uint8Array(size)], { type });
const forbidden = queueFetch(); // any call throws "unexpected extra fetch call"

beforeEach(() => clearFdcCache());

describe('isDemoMode', () => {
  it('is on only for ?demo=1', () => {
    expect(isDemoMode('?demo=1')).toBe(true);
    expect(isDemoMode('?demo=0')).toBe(false);
    expect(isDemoMode('')).toBe(false);
    expect(isDemoMode('?x=1&demo=1')).toBe(true);
  });
});

describe('Demo Mode makes no network calls', () => {
  it('analyzeMeal returns the fixture without fetching', async () => {
    const items = await analyzeMeal(blob(), { demo: true, fetch: forbidden.fn });
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((i) => i.portionG.lo <= i.portionG.hi)).toBe(true);
    expect(forbidden.calls).toHaveLength(0);
  });
  it('searchFoods answers every demo candidate from the bundled list without fetching', async () => {
    const items = await analyzeMeal(blob(), { demo: true, fetch: forbidden.fn });
    for (const i of items) {
      const m = await searchFoods(i.label, { demo: true, fetch: forbidden.fn });
      expect(m.length, i.label).toBeGreaterThan(0);
      expect(m.length).toBeLessThanOrEqual(5);
    }
    expect(forbidden.calls).toHaveLength(0);
  });
  it('demoSearch returns [] for an unmatched query', () => {
    expect(demoSearch('xylophone')).toEqual([]);
    expect(demoSearch('  ')).toEqual([]);
  });
});

describe('analyzeMeal against the function contract', () => {
  it('posts base64 JSON and returns validated candidates', async () => {
    const f = queueFetch(
      jsonRes({
        items: [{ label: 'Egg', portionG: { lo: 50, hi: 100 }, confidence: 0.7, protein: 12 }],
      }),
    );
    const items = await analyzeMeal(blob(10), { demo: false, fetch: f.fn });
    expect(items).toEqual([{ label: 'Egg', portionG: { lo: 50, hi: 100 }, confidence: 0.7 }]);
    expect(f.calls[0].url).toBe('/api/vision');
    const sent = JSON.parse(String(f.calls[0].init?.body));
    expect(sent.mimeType).toBe('image/jpeg');
    expect(atob(sent.image)).toHaveLength(10);
  });

  it('rejects an oversize blob before sending', async () => {
    await expect(
      analyzeMeal(blob(MAX_IMAGE_BYTES + 1), { demo: false, fetch: forbidden.fn }),
    ).rejects.toMatchObject({ code: 'TOO_LARGE' });
    expect(forbidden.calls).toHaveLength(0);
  });

  it('maps NOT_CONFIGURED to a message that suggests Demo Mode and manual entry', async () => {
    const f = queueFetch(jsonRes({ error: { code: 'NOT_CONFIGURED', message: 'x' } }, 503));
    const err = (await analyzeMeal(blob(), { demo: false, fetch: f.fn }).catch(
      (e) => e,
    )) as ServiceError;
    expect(err).toBeInstanceOf(ServiceError);
    expect(err.code).toBe('NOT_CONFIGURED');
    expect(err.fallbacks).toEqual(['demo', 'manual']);
    expect(err.message).toMatch(/Demo Mode/);
  });

  it('keeps retryAfter on RATE_LIMITED', async () => {
    const f = queueFetch(
      jsonRes({ error: { code: 'RATE_LIMITED', message: 'x', retryAfter: 42 } }, 429),
    );
    await expect(analyzeMeal(blob(), { demo: false, fetch: f.fn })).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      retryAfter: 42,
    });
  });

  it('treats an HTML response (no function behind /api) as UNAVAILABLE', async () => {
    const f = queueFetch(new Response('<html></html>', { status: 200 }));
    const err = (await analyzeMeal(blob(), { demo: false, fetch: f.fn }).catch(
      (e) => e,
    )) as ServiceError;
    expect(err.code).toBe('UNAVAILABLE');
    expect(err.fallbacks).toContain('demo');
  });

  it('maps a thrown fetch to NETWORK', async () => {
    const f = queueFetch(new TypeError('Failed to fetch'));
    await expect(analyzeMeal(blob(), { demo: false, fetch: f.fn })).rejects.toMatchObject({
      code: 'NETWORK',
    });
  });

  it('maps a non-conforming success body to VISION_SCHEMA and an empty one to NO_FOOD', async () => {
    const bad = queueFetch(jsonRes({ items: [{ label: 'x' }] }));
    await expect(analyzeMeal(blob(), { demo: false, fetch: bad.fn })).rejects.toMatchObject({
      code: 'VISION_SCHEMA',
    });
    const empty = queueFetch(jsonRes({ items: [] }));
    await expect(analyzeMeal(blob(), { demo: false, fetch: empty.fn })).rejects.toMatchObject({
      code: 'NO_FOOD',
    });
  });
});

describe('searchFoods against the function contract', () => {
  const body = {
    matches: [{ fdcId: 173424, description: 'Egg', dataType: 'SR Legacy', proteinPer100g: 12.58 }],
  };

  it('requests /api/fdc with an encoded query and caches in memory', async () => {
    const f = queueFetch(jsonRes(body));
    const a = await searchFoods(' Greek  yogurt ', { demo: false, fetch: f.fn });
    const b = await searchFoods('greek yogurt', { demo: false, fetch: f.fn });
    expect(a).toEqual(body.matches);
    expect(b).toEqual(body.matches);
    expect(f.calls).toHaveLength(1);
    expect(f.calls[0].url).toBe('/api/fdc?q=Greek%20yogurt');
  });

  it('returns [] for a blank query without fetching', async () => {
    expect(await searchFoods('  ', { demo: false, fetch: forbidden.fn })).toEqual([]);
  });

  it('does not cache errors and reports NOT_CONFIGURED with fallbacks', async () => {
    const f = queueFetch(
      jsonRes({ error: { code: 'NOT_CONFIGURED', message: 'x' } }, 503),
      jsonRes(body),
    );
    await expect(searchFoods('egg', { demo: false, fetch: f.fn })).rejects.toMatchObject({
      code: 'NOT_CONFIGURED',
      fallbacks: ['demo', 'manual'],
    });
    expect(await searchFoods('egg', { demo: false, fetch: f.fn })).toEqual(body.matches);
  });
});

describe('error titles', () => {
  it('never repeat the title as the message, and DAILY_LIMIT differs', async () => {
    const { ERROR_CODES } = await import('../../src/services/contracts');
    const { errorMessage, errorTitle } = await import('../../src/services/errors');
    for (const code of ERROR_CODES) {
      expect(errorTitle(code)).not.toBe(errorMessage(code));
      expect(errorMessage(code)).not.toContain(errorTitle(code));
    }
    expect(errorTitle('DAILY_LIMIT')).not.toMatch(/read all the photos/);
  });
});
