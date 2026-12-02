import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { interval, scale, sum } from '../../src/domain/interval';
import { suggest, type CuratedFood, type FoodTag } from '../../src/domain/suggest';
import { TAGS, foodsArb } from '../support/arb';

const RUNS = { numRuns: 300 };
const gapArb = fc
  .tuple(fc.double({ min: 0, max: 150, noNaN: true }), fc.double({ min: 0, max: 150, noNaN: true }))
  .map(([a, b]) => interval(Math.min(a, b), Math.max(a, b)))
  .filter((g) => g.hi > 0);
const hintArb = fc.constantFrom('SMALL' as const, 'NORMAL' as const, 'LARGE' as const);
const excludedArb = fc.subarray(TAGS);

const lowSum = (foods: CuratedFood[]) =>
  sum(foods.map((f) => scale(f.portionG, f.proteinPer100g))).lo;

/** Independent oracle: best Σ low protein over all allowed combos of size 1–3 (id order). */
function oracle(foods: CuratedFood[], excluded: FoodTag[]) {
  const allowed = foods
    .filter((f) => !f.tags.some((t) => excluded.includes(t)))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const combos: CuratedFood[][] = [];
  for (let i = 0; i < allowed.length; i++) {
    combos.push([allowed[i]]);
    for (let j = i + 1; j < allowed.length; j++) {
      combos.push([allowed[i], allowed[j]]);
      for (let k = j + 1; k < allowed.length; k++)
        combos.push([allowed[i], allowed[j], allowed[k]]);
    }
  }
  return { allowed, combos };
}

describe('suggest properties', () => {
  // Feature: nutrition-engine, Property 8: Robust suggestions — Validates: 7.1, 7.2, 7.3, 7.5
  it('Property 8: covers gap.hi at the low end when possible, otherwise partial; no excluded or duplicate foods', () => {
    fc.assert(
      fc.property(gapArb, foodsArb(), excludedArb, hintArb, (g, foods, excluded, hint) => {
        const s = suggest(g, foods, excluded, hint);
        const { allowed, combos } = oracle(foods, excluded);
        if (allowed.length === 0) {
          expect(s).toBeNull();
          return;
        }
        expect(s).not.toBeNull();
        const r = s!;
        expect(r.foods.length).toBeGreaterThanOrEqual(1);
        expect(r.foods.length).toBeLessThanOrEqual(3);
        expect(new Set(r.foods.map((f) => f.id)).size).toBe(r.foods.length);
        for (const f of r.foods) expect(f.tags.some((t) => excluded.includes(t))).toBe(false);
        expect(r.protein.lo).toBe(lowSum(r.foods));

        const anyCovers = combos.some((c) => lowSum(c) >= g.hi);
        expect(r.partial).toBe(!anyCovers);
        if (!r.partial) expect(r.protein.lo).toBeGreaterThanOrEqual(g.hi);
        else expect(r.protein.lo).toBe(Math.max(...combos.map(lowSum)));
      }),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 8: Robust suggestions — Validates: 7.1
  it('Property 8: a zero gap returns null', () => {
    fc.assert(
      fc.property(foodsArb(), excludedArb, hintArb, (foods, excluded, hint) => {
        expect(suggest(interval(0, 0), foods, excluded, hint)).toBeNull();
      }),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 9: Suggestion determinism — Validates: 7.4
  it('Property 9: same result when called twice and when the food list is permuted', () => {
    fc.assert(
      fc.property(
        gapArb,
        foodsArb().chain((foods) =>
          fc.tuple(
            fc.constant(foods),
            fc.shuffledSubarray(foods, { minLength: foods.length, maxLength: foods.length }),
          ),
        ),
        excludedArb,
        hintArb,
        (g, [foods, shuffled], excluded, hint) => {
          const first = suggest(g, foods, excluded, hint);
          expect(suggest(g, foods, excluded, hint)).toEqual(first);
          expect(suggest(g, shuffled, excluded, hint)).toEqual(first);
        },
      ),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 8: Robust suggestions — Validates: 7.4
  it('among covering combinations the chosen one has the lowest volume (NORMAL hint)', () => {
    fc.assert(
      fc.property(gapArb, foodsArb(), excludedArb, (g, foods, excluded) => {
        const s = suggest(g, foods, excluded, 'NORMAL');
        if (!s || s.partial) return;
        const { combos } = oracle(foods, excluded);
        const vol = (c: CuratedFood[]) => c.reduce((t, f) => t + f.volumeMl, 0);
        const minVol = Math.min(...combos.filter((c) => lowSum(c) >= g.hi).map(vol));
        expect(vol(s.foods)).toBe(minVol);
      }),
      RUNS,
    );
  });
});
