import { describe, expect, it } from 'vitest';
import { handleVision, GEMINI_MODEL, type VisionDeps } from '../../netlify/functions/vision';
import { createRateLimiter } from '../../netlify/functions/lib/rate-limit';
import { MAX_IMAGE_BYTES } from '../../src/services/contracts';
import { fixture, jsonRes, queueFetch } from '../support/http';

const FAKE_KEY = 'fake-key';
const b64 = (bytes: number) => Buffer.alloc(bytes, 1).toString('base64');

function deps(fetchFn: typeof fetch, over: Partial<VisionDeps> = {}): VisionDeps {
  return {
    env: { GEMINI_API_KEY: FAKE_KEY },
    fetch: fetchFn,
    limiter: createRateLimiter({ max: 20, windowMs: 600_000, now: () => 0 }),
    sleep: async () => {},
    random: () => 0,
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
  it('returns sanitized candidates and calls Gemini with a response schema', async () => {
    const f = queueFetch(jsonRes(fixture('gemini/ok.json')));
    const res = await handleVision(photo(), deps(f.fn));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      items: [
        { label: 'Greek yogurt', portionG: { lo: 120, hi: 220 }, confidence: 0.8 },
        { label: 'Blueberries', portionG: { lo: 30, hi: 60 }, confidence: 0.6 },
      ],
    });
    expect(f.calls).toHaveLength(1);
    expect(f.calls[0].url).toContain(`/models/${GEMINI_MODEL}:generateContent`);
    const headers = f.calls[0].init?.headers as Record<string, string>;
    expect(headers['x-goog-api-key']).toBe(FAKE_KEY);
    const sent = JSON.parse(String(f.calls[0].init?.body));
    expect(sent.generationConfig.responseMimeType).toBe('application/json');
    expect(sent.generationConfig.responseSchema.required).toEqual(['items']);
    expect(JSON.stringify(sent)).not.toContain(FAKE_KEY);
  });

  it('drops nutrient fields the model added (3.3)', async () => {
    const f = queueFetch(jsonRes(fixture('gemini/with-nutrients.json')));
    const res = await handleVision(photo(), deps(f.fn));
    expect(res.status).toBe(200);
    const text = JSON.stringify(await res.json());
    for (const k of ['protein', 'calories', 'macros', 'totalCalories']) {
      expect(text).not.toContain(k);
    }
  });

  it('retries once on a schema failure, then succeeds (3.4)', async () => {
    const f = queueFetch(
      jsonRes(fixture('gemini/bad-schema.json')),
      jsonRes(fixture('gemini/ok.json')),
    );
    const res = await handleVision(photo(), deps(f.fn));
    expect(res.status).toBe(200);
    expect(f.calls).toHaveLength(2);
  });

  it('returns VISION_SCHEMA after two schema failures, including non-JSON text', async () => {
    const f = queueFetch(
      jsonRes(fixture('gemini/not-json.json')),
      jsonRes(fixture('gemini/bad-schema.json')),
    );
    const res = await handleVision(photo(), deps(f.fn));
    expect(res.status).toBe(502);
    expect(await code(res)).toBe('VISION_SCHEMA');
    expect(f.calls).toHaveLength(2);
  });

  it('returns NO_FOOD for an empty item list (3.6)', async () => {
    const f = queueFetch(jsonRes(fixture('gemini/no-food.json')));
    const res = await handleVision(photo(), deps(f.fn));
    expect(res.status).toBe(422);
    expect(await code(res)).toBe('NO_FOOD');
  });

  it('retries a 5xx once, then reports VISION_UPSTREAM', async () => {
    const f = queueFetch(jsonRes({}, 503), jsonRes({}, 500));
    const res = await handleVision(photo(), deps(f.fn));
    expect(res.status).toBe(502);
    expect(await code(res)).toBe('VISION_UPSTREAM');
    expect(f.calls).toHaveLength(2);
  });

  it('retries a network error once and can recover', async () => {
    const f = queueFetch(new Error('timeout'), jsonRes(fixture('gemini/ok.json')));
    expect((await handleVision(photo(), deps(f.fn))).status).toBe(200);
  });

  it('does not retry a 400 from upstream', async () => {
    const f = queueFetch(jsonRes({}, 400));
    const res = await handleVision(photo(), deps(f.fn));
    expect(await code(res)).toBe('VISION_UPSTREAM');
    expect(f.calls).toHaveLength(1);
  });

  it('returns NOT_CONFIGURED without calling upstream when the key is absent', async () => {
    const f = queueFetch();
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
  ])('returns 503 NOT_CONFIGURED with no upstream call for a %s key and a valid body', async (_n, env) => {
    const f = queueFetch(jsonRes(fixture('gemini/ok.json')));
    const res = await handleVision(photo(), deps(f.fn, { env }));
    expect(res.status).toBe(503);
    expect(await code(res)).toBe('NOT_CONFIGURED');
    expect(f.calls).toHaveLength(0);
    const bad = await handleVision(post('{nope'), deps(f.fn, { env }));
    expect(bad.status).toBe(503);
  });

  it('rejects non-POST, bad JSON and bad shapes', async () => {
    const f = queueFetch();
    const get = await handleVision(new Request('http://x/api/vision'), deps(f.fn));
    expect(get.status).toBe(405);
    expect(await code(await handleVision(post('{nope'), deps(f.fn)))).toBe('BAD_REQUEST');
    expect(
      await code(await handleVision(post({ image: 'a', mimeType: 'text/plain' }), deps(f.fn))),
    ).toBe('BAD_REQUEST');
    expect(f.calls).toHaveLength(0);
  });

  it('rejects images over 2 MB and accepts exactly 2 MB (12.1)', async () => {
    const f = queueFetch(jsonRes(fixture('gemini/ok.json')));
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
    const f = queueFetch(...Array.from({ length: 25 }, () => jsonRes(fixture('gemini/ok.json'))));
    const d = deps(f.fn, { limiter });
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
