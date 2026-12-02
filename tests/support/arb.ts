import fc from 'fast-check';
import { interval, type Interval } from '../../src/domain/interval';
import type { CuratedFood, FoodTag } from '../../src/domain/suggest';

const grams = (max = 10_000) => fc.double({ min: 0, max, noNaN: true, noDefaultInfinity: true });

export const intervalArb = (max = 10_000): fc.Arbitrary<Interval> =>
  fc.tuple(grams(max), grams(max)).map(([a, b]) => interval(Math.min(a, b), Math.max(a, b)));

export const TAGS: FoodTag[] = ['dairy', 'meat', 'fish', 'egg', 'soy', 'nuts', 'gluten', 'plant'];

export const foodArb: fc.Arbitrary<CuratedFood> = fc
  .record({
    id: fc.stringMatching(/^[a-z]{1,4}$/),
    fdcId: fc.integer({ min: 1, max: 9_999_999 }),
    proteinPer100g: fc.double({ min: 0, max: 100, noNaN: true }),
    kcalPer100g: fc.double({ min: 0, max: 900, noNaN: true }),
    portionG: intervalArb(400),
    volumeMl: fc.double({ min: 0, max: 500, noNaN: true }),
    drinkable: fc.boolean(),
    tags: fc.subarray(TAGS),
  })
  .map((f) => ({ ...f, name: `food ${f.id}` }));

/** Foods with unique ids (the curated list guarantees unique ids). */
export const foodsArb = (maxLen = 8): fc.Arbitrary<CuratedFood[]> =>
  fc.uniqueArray(foodArb, { maxLength: maxLen, selector: (f) => f.id });
