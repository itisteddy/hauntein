import { describe, expect, it } from 'vitest';
import {
  handleVision,
  resolveModel,
  GEMINI_MODEL,
  type VisionDeps,
} from '../../netlify/functions/vision';
import { createRateLimiter } from '../../netlify/functions/lib/rate-limit';
import { MAX_IMAGE_BYTES } from '../../src/services/contracts';
import { createMemoryCapStore, type CapStore } from '../../netlify/functions/lib/caps';
import { fixture } from '../support/http';

const FAKE_KEY = 'fake-key';
const b64 = (bytes: number) => Buffer.alloc(bytes, 1).toString('base64');

type Step = unknown | Error;
interface Call {
  model: string;
  config: Record<string, unknown>;
  contents: unknown;
}

/** Fake generate(): serves queued fixtures (as the model's text) or errors in order. Never touches the network. */
function queueGenerate(...steps: Step[]) {
  const calls: Call[] = [];
  const fn: VisionDeps['generate'] = async (request) => {
    calls.push(request as unknown as Call);
    if (steps.length === 0) throw new Error('unexpected extra generate call');
    const next = steps.shift();
    if (next instanceof Error) throw next;
    return textOf(next);
  };
  return { fn, calls };
}

/** Text of the first candidate part, like the SDK's response.text. */
function textOf(f: unknown): string {
  const r = f as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return r.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}
const upstream = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });

function deps(generate: VisionDeps['generate'], over: Partial<VisionDeps> = {}): VisionDeps {
  return {
    env: { GEMINI_API_KEY: FAKE_KEY },
    generate,
    limiter: createRateLimiter({ max: 20, windowMs: 600_000, now: () => 0 }),
    sleep: async () => {},
    random: () => 0,
    capStore: createMemoryCapStore(),
    now: () => Date.UTC(2026, 0, 15, 12),
    ...over,
  };
}

const post = (body: unknown, ip = '1.1.1.1') =>
  new Request('http://x/api/vision', {
    method: 'POST',
    headers: { 'x-nf-client-connection-ip': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const photo = () => post({ image: b64(1000), mimeType: 'image/jpeg' });
const code = async (r: Response) => ((await r.json()) as { error: { code: string } }).error.code;

describe('vision function contract', () => {
  it('returns sanitized candidates and calls the model with cost controls and a response schema', async () => {
    const f = queueGenerate(fixture('gemini/ok.json'));
    const res = await handleVision(photo(), deps(f.fn));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      items: [
        { label: 'Greek yogurt', portionG: { lo: 120, hi: 220 }, confidence: 0.8 },
        { label: 'Blueberries', portionG: { lo: 30, hi: 60 }, confidence: 0.6 },
      ],
    });
    expect(f.calls).toHaveLength(1);
    const { model, config } = f.calls[0];
    expect(model).toBe(GEMINI_MODEL);
    expect(model).toBe('gemini-3.1-flash-lite');
    expect(config.responseMimeType).toBe('application/json');
    expect((config.responseSchema as { required: string[] }).required).toEqual(['items']);
    expect(config.maxOutputTokens).toBe(400);
    expect(config.temperature).toBe(0.2);
    expect(config.thinkingConfig).toEqual({ thinkingLevel: 'MINIMAL' });
    expect(config.httpOptions).toEqual({ timeout: 8000 });
    expect(config.abortSignal).toBeInstanceOf(AbortSignal);
    const prompt = JSON.stringify(f.calls[0].contents);
    expect(prompt).toContain('Do not give calories, protein');
    expect(JSON.stringify(f.calls[0])).not.toContain(FAKE_KEY);
  });

  it('honours a valid VISION_MODEL override and ignores an invalid one', async () => {
    expect(resolveModel({ VISION_MODEL: 'gemini-3.1-flash' })).toBe('gemini-3.1-flash');
    for (const bad of ['', 'Gemini 3', 'a/b', 'x;y', 'UPPER']) {
      expect(resolveModel({ VISION_MODEL: bad })).toBe(GEMINI_MODEL);
    }
    expect(resolveModel({})).toBe(GEMINI_MODEL);
    const f = queueGenerate(fixture('gemini/ok.json'));
    await handleVision(
      photo(),
      deps(f.fn, { env: { GEMINI_API_KEY: FAKE_KEY, VISION_MODEL: 'gemini-x.1' } }),
    );
    expect(f.calls[0].model).toBe('gemini-x.1');
  });

  it('drops nutrient fields the model added (3.3)', async () => {
    const f = queueGenerate(fixture('gemini/with-nutrients.json'));
    const res = await handleVision(photo(), deps(f.fn));
    expect(res.status).toBe(200);
    const text = JSON.stringify(await res.json());
    for (const k of ['protein', 'calories', 'macros', 'totalCalories']) {
      expect(text).not.toContain(k);
    }
  });

  it('retries once on a schema failure, then succeeds (3.4)', async () => {
    const f = queueGenerate(fixture('gemini/bad-schema.json'), fixture('gemini/ok.json'));
    const res = await handleVision(photo(), deps(f.fn));
    expect(res.status).toBe(200);
    expect(f.calls).toHaveLength(2);
  });

  it('returns VISION_SCHEMA after two schema failures, including non-JSON text', async () => {
    const f = queueGenerate(fixture('gemini/not-json.json'), fixture('gemini/bad-schema.json'));
    const res = await handleVision(photo(), deps(f.fn));
    expect(res.status).toBe(502);
    expect(await code(res)).toBe('VISION_SCHEMA');
    expect(f.calls).toHaveLength(2);
  });

  it('returns NO_FOOD for an empty item list (3.6)', async () => {
    const f = queueGenerate(fixture('gemini/no-food.json'));
    const res = await handleVision(photo(), deps(f.fn));
    expect(res.status).toBe(422);
    expect(await code(res)).toBe('NO_FOOD');
  });

  it('retries a 5xx once, then reports VISION_UPSTREAM', async () => {
    const f = queueGenerate(upstream(503), upstream(500));
    const res = await handleVision(photo(), deps(f.fn));
    expect(res.status).toBe(502);
    expect(await code(res)).toBe('VISION_UPSTREAM');
    expect(f.calls).toHaveLength(2);
  });

  it('retries a network error once and can recover', async () => {
    const f = queueGenerate(new Error('timeout'), fixture('gemini/ok.json'));
    expect((await handleVision(photo(), deps(f.fn))).status).toBe(200);
  });

  it('does not retry a 400 from upstream', async () => {
    const f = queueGenerate(upstream(400));
    const res = await handleVision(photo(), deps(f.fn));
    expect(await code(res)).toBe('VISION_UPSTREAM');
    expect(f.calls).toHaveLength(1);
  });

  it('returns NOT_CONFIGURED without calling upstream when the key is absent', async () => {
    const f = queueGenerate();
    const res = await handleVision(photo(), deps(f.fn, { env: {} }));
    expect(res.status).toBe(503);
    expect(await code(res)).toBe('NOT_CONFIGURED');
    expect(f.calls).toHaveLength(0);
  });

  it.each([
    ['absent', {}],
    ['empty', { GEMINI_API_KEY: '' }],
    ['whitespace-only', { GEMINI_API_KEY: '   \t\n' }],
    ['literal undefined', { GEMINI_API_KEY: 'undefined' }],
    ['placeholder', { GEMINI_API_KEY: 'your_key_here' }],
  ])(
    'returns 503 NOT_CONFIGURED with no upstream call for a %s key and a valid body',
    async (_n, env) => {
      const f = queueGenerate(fixture('gemini/ok.json'));
      const res = await handleVision(photo(), deps(f.fn, { env }));
      expect(res.status).toBe(503);
      expect(await code(res)).toBe('NOT_CONFIGURED');
      expect(f.calls).toHaveLength(0);
      const bad = await handleVision(post('{nope'), deps(f.fn, { env }));
      expect(bad.status).toBe(503);
    },
  );

  it('rejects non-POST, bad JSON and bad shapes', async () => {
    const f = queueGenerate();
    const get = await handleVision(new Request('http://x/api/vision'), deps(f.fn));
    expect(get.status).toBe(405);
    expect(await code(await handleVision(post('{nope'), deps(f.fn)))).toBe('BAD_REQUEST');
    expect(
      await code(await handleVision(post({ image: 'a', mimeType: 'text/plain' }), deps(f.fn))),
    ).toBe('BAD_REQUEST');
    expect(f.calls).toHaveLength(0);
  });

  it('rejects images over 1.5 MiB and accepts exactly 1.5 MiB (12.1)', async () => {
    const f = queueGenerate(fixture('gemini/ok.json'));
    const big = await handleVision(
      post({ image: b64(MAX_IMAGE_BYTES + 3), mimeType: 'image/jpeg' }),
      deps(f.fn),
    );
    expect(big.status).toBe(413);
    expect(await code(big)).toBe('TOO_LARGE');
    expect(f.calls).toHaveLength(0);
    const edge = await handleVision(
      post({ image: b64(MAX_IMAGE_BYTES), mimeType: 'image/jpeg' }),
      deps(f.fn),
    );
    expect(edge.status).toBe(200);
  });

  it('limits each IP to 20 requests per 10 minutes with a retry hint (12.2)', async () => {
    let t = 0;
    const limiter = createRateLimiter({ max: 20, windowMs: 600_000, now: () => t });
    const f = queueGenerate(...Array.from({ length: 25 }, () => fixture('gemini/ok.json')));
    const d = deps(f.fn, {
      limiter,
      env: { GEMINI_API_KEY: FAKE_KEY, VISION_IP_DAILY_CAP: '100', VISION_DAILY_CAP: '100' },
    });
    for (let i = 0; i < 20; i++) expect((await handleVision(photo(), d)).status).toBe(200);
    const limited = await handleVision(photo(), d);
    expect(limited.status).toBe(429);
    expect(await code(limited)).toBe('RATE_LIMITED');
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
    // Another IP is unaffected.
    expect(
      (await handleVision(post({ image: b64(10), mimeType: 'image/jpeg' }, '2.2.2.2'), d)).status,
    ).toBe(200);
    // After the window passes the first IP may call again.
    t = 600_000;
    expect((await handleVision(photo(), d)).status).toBe(200);
  });
});

/** A store that records every call. */
function spyStore(inner: CapStore = createMemoryCapStore()) {
  const calls: string[] = [];
  const store: CapStore = {
    get: (k) => (calls.push('get'), inner.get(k)),
    set: (k, c, e) => (calls.push('set'), inner.set(k, c, e)),
  };
  return { store, calls };
}

describe('vision usage caps', () => {
  const ok = () =>
    queueGenerate(
      fixture('gemini/ok.json'),
      fixture('gemini/ok.json'),
      fixture('gemini/ok.json'),
      fixture('gemini/ok.json'),
    );

  it('returns 429 DAILY_LIMIT with retryAfter and header, and no model call, once the per-IP cap is used', async () => {
    const f = ok();
    const d = deps(f.fn);
    for (let i = 0; i < 3; i++) expect((await handleVision(photo(), d)).status).toBe(200);
    const res = await handleVision(photo(), d);
    expect(res.status).toBe(429);
    const body = (await res.json()) as {
      error: { code: string; retryAfter: number; message: string };
    };
    expect(body.error.code).toBe('DAILY_LIMIT');
    expect(body.error.retryAfter).toBe(12 * 3600);
    expect(res.headers.get('retry-after')).toBe(String(12 * 3600));
    expect(JSON.stringify(body)).not.toMatch(/\b3\b|ip|month/i);
    expect(f.calls).toHaveLength(3);
  });

  it('fails closed with 503 CAP_UNAVAILABLE and no model call when the store throws', async () => {
    const f = ok();
    const store: CapStore = {
      get: async () => {
        throw new Error('blobs down');
      },
      set: async () => true,
    };
    const res = await handleVision(photo(), deps(f.fn, { capStore: store }));
    expect(res.status).toBe(503);
    expect(await code(res)).toBe('CAP_UNAVAILABLE');
    expect(f.calls).toHaveLength(0);
  });

  it('fails closed when conflicts exhaust the retries', async () => {
    const f = ok();
    const store: CapStore = { get: async () => ({ count: 0, etag: 'a' }), set: async () => false };
    const res = await handleVision(photo(), deps(f.fn, { capStore: store }));
    expect(res.status).toBe(503);
    expect(await code(res)).toBe('CAP_UNAVAILABLE');
    expect(f.calls).toHaveLength(0);
  });

  it('does not touch the store for 405, NOT_CONFIGURED, 400 or 413', async () => {
    const f = ok();
    const s = spyStore();
    const d = deps(f.fn, { capStore: s.store });
    await handleVision(new Request('http://x/api/vision'), d);
    await handleVision(photo(), { ...d, env: {} });
    await handleVision(post('not json'), d);
    await handleVision(post({ image: 1 }), d);
    await handleVision(post({ image: b64(MAX_IMAGE_BYTES + 10), mimeType: 'image/jpeg' }), d);
    expect(s.calls).toEqual([]);
    expect(f.calls).toHaveLength(0);
  });

  it('the override header lowers the limit (0 always denies) and never raises it', async () => {
    const f = ok();
    const d = deps(f.fn);
    const withHeader = (v: string) =>
      new Request('http://x/api/vision', {
        method: 'POST',
        headers: { 'x-nf-client-connection-ip': '2.2.2.2', 'x-hauntein-cap-override': v },
        body: JSON.stringify({ image: b64(1000), mimeType: 'image/jpeg' }),
      });
    expect((await handleVision(withHeader('0'), d)).status).toBe(429);
    expect(f.calls).toHaveLength(0);
    expect((await handleVision(withHeader('999'), d)).status).toBe(200);
    expect((await handleVision(withHeader('abc'), d)).status).toBe(200);
    expect((await handleVision(withHeader('-1'), d)).status).toBe(200);
    expect((await handleVision(withHeader('999'), d)).status).toBe(429); // default per-IP cap of 3 still holds
  });
});
