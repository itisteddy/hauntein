import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { requireApiKey } from '../../packages/usda-fdc-mcp/src/config';
import { createFdcClient, proteinFrom } from '../../packages/usda-fdc-mcp/src/fdc';
import { createServer } from '../../packages/usda-fdc-mcp/src/server';
import { verifyFoodList } from '../../packages/usda-fdc-mcp/src/verify';
import { fixture, jsonRes } from '../support/http';

/** Fake FDC: serves recorded-shape fixtures by URL. Records calls. Never touches the network. */
function fakeFdc() {
  const calls: { url: string; key: string | null }[] = [];
  const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push({ url: url.toString(), key: new Headers(init?.headers).get('x-api-key') });
    if (url.pathname.endsWith('/foods/search'))
      return jsonRes(fixture('fdc/search-preferred.json'));
    const id = url.pathname.split('/').pop();
    if (id === '173424' || id === '170903') return jsonRes(fixture(`fdc/food-${id}.json`));
    return new Response('{}', { status: 404 });
  }) as typeof fetch;
  return { fn, calls };
}

const curatedFixture = resolve(__dirname, '../fixtures/curated-with-mismatch.json');

describe('config', () => {
  it('fails with a clear message when FDC_API_KEY is missing or blank (13.3)', () => {
    expect(() => requireApiKey({})).toThrow(/FDC_API_KEY is not set/);
    expect(() => requireApiKey({ FDC_API_KEY: '   ' })).toThrow(/FDC_API_KEY is not set/);
    expect(requireApiKey({ FDC_API_KEY: ' k ' })).toBe('k');
  });
  it('does not echo a key value in the error', () => {
    try {
      requireApiKey({});
    } catch (e) {
      expect(String(e)).not.toMatch(/[A-Za-z0-9]{30,}/);
    }
  });
});

describe('FDC client', () => {
  it('reads protein from nutrient number 203 in both response shapes', () => {
    expect(
      proteinFrom([
        { nutrientNumber: '208', value: 1 },
        { nutrientNumber: '203', value: 3 },
      ]),
    ).toBe(3);
    expect(proteinFrom([{ nutrient: { id: 1003, number: '203' }, amount: 4 }])).toBe(4);
    expect(proteinFrom([{ nutrient: { id: 1008, number: '208' }, amount: 4 }])).toBeNull();
  });
  it('sends the key as a header, defaults to preferred data types, and returns null on 404', async () => {
    const f = fakeFdc();
    const c = createFdcClient({ apiKey: 'fake-key', fetch: f.fn });
    const found = await c.searchFoods('egg');
    expect(found.map((x) => x.proteinPer100g)).toEqual([12.58, 10.19, null]);
    const u = new URL(f.calls[0].url);
    expect(u.searchParams.get('dataType')).toBe('Foundation,SR Legacy,Survey (FNDDS)');
    expect(f.calls[0].url).not.toContain('fake-key');
    expect(f.calls[0].key).toBe('fake-key');
    expect(await c.getFood(999999)).toBeNull();
    expect(await c.getFood(173424)).toMatchObject({ fdcId: 173424, proteinPer100g: 12.58 });
  });
});

describe('verify_food_list logic (13.2)', () => {
  it('flags a wrong protein, a missing id and an entry without an id; accepts a 0.5 g delta', async () => {
    const c = createFdcClient({ apiKey: 'fake-key', fetch: fakeFdc().fn });
    const rows = await verifyFoodList(c, curatedFixture);
    expect(rows.map((r) => [r.name?.slice(0, 12), r.exists, r.ok])).toEqual([
      ['Egg, hard-bo', true, true],
      ['Greek yogurt', true, false],
      ['Greek yogurt', true, true],
      ['Nonexistent ', false, false],
      ['Entry with n', false, false],
    ]);
    expect(rows[1]).toMatchObject({ expectedProtein: 15, actualProtein: 10.19, delta: 4.81 });
    expect(rows[2].delta).toBe(0.5);
    expect(rows[3]).toMatchObject({ fdcId: 999999, actualProtein: null, delta: null });
  });
  it('rejects non-JSON paths', async () => {
    const c = createFdcClient({ apiKey: 'fake-key', fetch: fakeFdc().fn });
    await expect(verifyFoodList(c, '/etc/passwd')).rejects.toThrow(/\.json/);
  });
});

describe('MCP tools over an in-memory transport (13.1)', () => {
  async function connect() {
    const server = createServer(createFdcClient({ apiKey: 'fake-key', fetch: fakeFdc().fn }));
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'test', version: '0' });
    await Promise.all([server.connect(a), client.connect(b)]);
    return client;
  }
  const payload = (r: unknown) =>
    JSON.parse((r as { content: { text: string }[] }).content[0].text);

  it('exposes exactly the four tools', async () => {
    const client = await connect();
    const names = (await client.listTools()).tools.map((t) => t.name).sort();
    expect(names).toEqual(['get_food', 'protein_per_100g', 'search_foods', 'verify_food_list']);
  });

  it('runs each tool against fixtures', async () => {
    const client = await connect();
    const search = payload(
      await client.callTool({ name: 'search_foods', arguments: { query: 'egg', pageSize: 3 } }),
    );
    expect(search[0]).toMatchObject({ fdcId: 173424, proteinPer100g: 12.58 });
    expect(
      payload(await client.callTool({ name: 'get_food', arguments: { fdcId: 170903 } })),
    ).toMatchObject({ description: 'Yogurt, Greek, plain, nonfat' });
    expect(
      payload(await client.callTool({ name: 'get_food', arguments: { fdcId: 999999 } })),
    ).toBeNull();
    expect(
      payload(await client.callTool({ name: 'protein_per_100g', arguments: { fdcId: 173424 } })),
    ).toEqual({ fdcId: 173424, exists: true, proteinPer100g: 12.58 });
    const verify = payload(
      await client.callTool({ name: 'verify_food_list', arguments: { path: curatedFixture } }),
    );
    expect(verify.map((r: { ok: boolean }) => r.ok)).toEqual([true, false, true, false, false]);
  });

  it('returns a tool error, not a crash, for a bad path', async () => {
    const client = await connect();
    const r = (await client.callTool({
      name: 'verify_food_list',
      arguments: { path: 'x.txt' },
    })) as { isError?: boolean };
    expect(r.isError).toBe(true);
  });
});
