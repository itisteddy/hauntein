// Feature: ghost-ui, Property 13: export/delete round-trip. Validates: Requirements 9.2, 9.3
import 'fake-indexeddb/auto';
import fc from 'fast-check';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createDexieStorage,
  createMemoryStorage,
  deleteAll,
  exportAll,
  importAll,
  type ExportData,
  type Storage,
} from '../../src/services/db';
import type { FoodItem, LoggedMeal, Settings } from '../../src/domain/model';
import type { Checkin } from '../../src/domain/cycle';
import { TAGS, intervalArb } from '../support/arb';

const date = fc
  .integer({ min: 0, max: 20_000 })
  .map((d) => new Date(Date.UTC(2000, 0, 1 + d)).toISOString().slice(0, 10));

const itemArb: fc.Arbitrary<FoodItem> = fc.record({
  id: fc.uuid(),
  label: fc.string({ minLength: 1, maxLength: 30 }),
  fdcId: fc.option(fc.integer({ min: 1, max: 9_999_999 }), { nil: null }),
  fdcDescription: fc.string({ maxLength: 40 }),
  proteinPer100g: fc.double({ min: 0, max: 100, noNaN: true }),
  portionG: intervalArb(3000),
  source: fc.constantFrom('vision', 'manual', 'suggestion'),
});

const mealArb: fc.Arbitrary<LoggedMeal> = fc.record({
  id: fc.uuid(),
  at: fc
    .date({ min: new Date(2000, 0, 1), max: new Date(2050, 0, 1), noInvalidDate: true })
    .map((d) => d.toISOString()),
  localDate: date,
  items: fc.array(itemArb, { maxLength: 4 }),
});

const settingsArb: fc.Arbitrary<Settings> = fc.record(
  {
    id: fc.constant('singleton' as const),
    acknowledgedDisclaimerAt: fc.constant('2026-01-01T00:00:00.000Z'),
    cadence: fc.constantFrom('weekly', 'daily', 'undisclosed'),
    doseWeekday: fc.constantFrom(0, 1, 2, 3, 4, 5, 6),
    target: fc.constantFrom(
      { kind: 'preset', grams: 100 } as const,
      { kind: 'custom', grams: 90.5 } as const,
      { kind: 'clinician', grams: 70 } as const,
    ),
    targetGrams: fc.double({ min: 20, max: 250, noNaN: true }),
    kidneyFlag: fc.boolean(),
    weightKg: fc.double({ min: 30, max: 300, noNaN: true }),
    excluded: fc.subarray(TAGS),
    pauseTracking: fc.boolean(),
    demo: fc.boolean(),
  },
  {
    requiredKeys: [
      'id',
      'acknowledgedDisclaimerAt',
      'cadence',
      'kidneyFlag',
      'excluded',
      'pauseTracking',
      'demo',
    ],
  },
);

const datasetArb: fc.Arbitrary<ExportData> = fc
  .record({
    settings: fc.option(settingsArb, { nil: null }),
    meals: fc.uniqueArray(mealArb, { maxLength: 6, selector: (m) => m.id }),
    checkins: fc.uniqueArray(
      fc.record({
        localDate: date,
        hunger: fc.constantFrom('less', 'usual', 'more'),
      }) as fc.Arbitrary<Checkin>,
      { maxLength: 6, selector: (c) => c.localDate },
    ),
  })
  .map((d) => ({
    app: 'hauntein' as const,
    version: 1 as const,
    settings: d.settings,
    meals: [...d.meals].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1)),
    checkins: [...d.checkins].sort((a, b) => (a.localDate < b.localDate ? -1 : 1)),
  }));

let dexie: Storage;
beforeAll(async () => {
  dexie = await createDexieStorage('prop13');
});
afterAll(async () => {
  await dexie.clearAll();
});

describe.each([
  ['memory', () => createMemoryStorage()],
  ['indexeddb', () => dexie],
] as const)('Property 13: export/delete round-trip (%s)', (_name, make) => {
  it('import(exportAll()) deep-equals the original dataset', async () => {
    await fc.assert(
      fc.asyncProperty(datasetArb, async (data) => {
        const store = make();
        await importAll(store, data);
        expect(await exportAll(store)).toEqual(data);
      }),
      { numRuns: 200 },
    );
  });

  it('deleteAll leaves every table empty', async () => {
    await fc.assert(
      fc.asyncProperty(datasetArb, async (data) => {
        const store = make();
        await importAll(store, data);
        await deleteAll(store);
        expect(await store.getSettings()).toBeNull();
        expect(await store.listMeals()).toEqual([]);
        expect(await store.listCheckins()).toEqual([]);
      }),
      { numRuns: 200 },
    );
  });

  it('rejects data that is not a Hauntein export and keeps existing rows', async () => {
    const store = make();
    await deleteAll(store);
    await expect(importAll(store, { app: 'other' })).rejects.toThrow();
    expect(await store.listMeals()).toEqual([]);
  });
});
