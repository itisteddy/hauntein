import { describe, expect, it } from 'vitest';
import { handleFdc, type FdcDeps } from '../../netlify/functions/fdc';
import { createMemoryCapStore, type CapStore } from '../../netlify/functions/lib/caps';
import { FN_MESSAGES } from '../../netlify/functions/lib/messages';
import { createRateLimiter } from '../../netlify/functions/lib/rate-limit';
import { handleVision, type VisionDeps } from '../../netlify/functions/vision';
import { ERROR_CODES } from '../../src/services/contracts';
import { errorMessage, errorTitle, ServiceError } from '../../src/services/errors';
import { PRIVATE_MODE_BANNER } from '../../src/services/db';

const BANNED = /\b(server|resting|rest|breather|spirits?|squint\w*|fog\w*|lantern)\b/i;
const RETRY = /try again|won['’]t help|will not help/i;
const NEXT =
  /by hand|demo mode|check your connection|normal window|pick a food|search for another/i;
const NO_PROMISE = /\b(will|cure|treat|prevent)s?\b/i;

function assertVoice(text: string) {
  expect(text).not.toMatch(BANNED);
  expect(text).toMatch(RETRY);
  expect(text).toMatch(NEXT);
  expect(text).not.toMatch(NO_PROMISE);
  expect(text.length).toBeLessThan(220);
}

describe('client error copy, every ErrorCode', () => {
  for (const code of ERROR_CODES) {
    it(`${code}: banned words, title vs message, retry statement, next action`, () => {
      const title = errorTitle(code);
      const message = errorMessage(code);
      expect(title).not.toMatch(BANNED);
      expect(message).not.toBe(title);
      expect(message.toLowerCase()).not.toContain(title.toLowerCase());
      assertVoice(message);
      expect(new ServiceError(code).message).toBe(message);
    });
  }
  it('the default title is not one of the banned metaphors', () => {
    expect(errorTitle(undefined)).not.toMatch(BANNED);
  });
  it('the private-mode banner follows the same voice', () => {
    assertVoice(PRIVATE_MODE_BANNER);
  });
});

describe('function message constants', () => {
  for (const [name, text] of Object.entries(FN_MESSAGES)) {
    it(`${name} follows the voice`, () => assertVoice(text));
  }
});

const fdcDeps = (env: Record<string, string>): FdcDeps => ({
  env,
  fetch: (async () => {
    throw new Error('no network in tests');
  }) as typeof fetch,
  limiter: createRateLimiter({ max: 20, windowMs: 600_000, now: () => 0 }),
  now: () => 0,
  cache: new Map(),
});
const visionDeps = (env: Record<string, string>, capStore: CapStore): VisionDeps => ({
  env,
  generate: async () => {
    throw new Error('no network in tests');
  },
  limiter: createRateLimiter({ max: 20, windowMs: 600_000, now: () => 0 }),
  sleep: async () => {},
  random: () => 0,
  capStore,
  now: () => Date.UTC(2026, 0, 15, 12),
});
const message = async (r: Response) =>
  ((await r.json()) as { error: { message: string } }).error.message;
const photoReq = () =>
  new Request('http://x/api/vision', {
    method: 'POST',
    body: JSON.stringify({
      image: Buffer.alloc(100, 1).toString('base64'),
      mimeType: 'image/jpeg',
    }),
  });

describe('messages returned by the functions', () => {
  it('vision NOT_CONFIGURED', async () => {
    const res = await handleVision(photoReq(), visionDeps({}, createMemoryCapStore()));
    expect(res.status).toBe(503);
    assertVoice(await message(res));
  });
  it('fdc NOT_CONFIGURED', async () => {
    const res = await handleFdc(new Request('http://x/api/fdc?q=egg'), fdcDeps({}));
    expect(res.status).toBe(503);
    assertVoice(await message(res));
  });
  it('vision CAP_UNAVAILABLE', async () => {
    const broken: CapStore = {
      get: async () => {
        throw new Error('down');
      },
      set: async () => false,
    };
    const res = await handleVision(photoReq(), visionDeps({ GEMINI_API_KEY: 'fake-key' }, broken));
    expect(res.status).toBe(503);
    const text = await message(res);
    assertVoice(text);
    expect(text).toContain('photo reading is paused');
  });
  it('fdc bad query and wrong method', async () => {
    const d = fdcDeps({ FDC_API_KEY: 'fake-key' });
    assertVoice(await message(await handleFdc(new Request('http://x/api/fdc?q='), d)));
    assertVoice(
      await message(await handleFdc(new Request('http://x/api/fdc', { method: 'POST' }), d)),
    );
  });
  it('vision wrong method and bad body', async () => {
    const d = visionDeps({ GEMINI_API_KEY: 'fake-key' }, createMemoryCapStore());
    assertVoice(
      await message(await handleVision(new Request('http://x/api/vision', { method: 'GET' }), d)),
    );
    assertVoice(
      await message(
        await handleVision(new Request('http://x/api/vision', { method: 'POST', body: 'no' }), d),
      ),
    );
  });
});
