import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { gap } from '../../src/domain/ghost';
import { gapCopy } from '../../src/domain/gapCopy';
import { add, displayHigh, interval } from '../../src/domain/interval';
import { mealEffect } from '../../src/domain/reaction';
import { intervalArb } from '../support/arb';

const RUNS = { numRuns: 500 };
const target = fc.double({ min: 1, max: 400, noNaN: true });
const small = intervalArb(300);
/** A range that starts at 0 and is not preceded by a digit. */
const ZERO_START = /(^|[^\d.])0–/;

describe('mealEffect properties', () => {
  it('banished only when the low end of the day reaches the target after not before', () => {
    fc.assert(
      fc.property(small, small, target, (before, meal, t) => {
        const after = add(before, meal);
        const e = mealEffect(before, after, t);
        expect(e.kind === 'BANISHED_BY_MEAL').toBe(before.lo < t && after.lo >= t);
        expect(e.stateAfter === 'BANISHED').toBe(after.lo >= t);
        expect(e.share).toBeGreaterThanOrEqual(0);
        expect(e.share).toBeLessThanOrEqual(1);
        expect(e.lowGain).toBeLessThanOrEqual(e.highGain + 1e-9);
      }),
      RUNS,
    );
  });
  it('share never decreases as the low-end gain grows', () => {
    fc.assert(
      fc.property(
        small,
        fc.double({ min: 0, max: 200, noNaN: true }),
        fc.double({ min: 0, max: 200, noNaN: true }),
        fc.double({ min: 0, max: 100, noNaN: true }),
        target,
        (before, a, b, spread, t) => {
          const [g1, g2] = a <= b ? [a, b] : [b, a];
          const mk = (g: number) => add(before, interval(g, g + spread));
          const e1 = mealEffect(before, mk(g1), t);
          const e2 = mealEffect(before, mk(g2), t);
          expect(e2.share).toBeGreaterThanOrEqual(e1.share - 1e-12);
        },
      ),
      RUNS,
    );
  });
  it('the delta uses the low end, not the high end', () => {
    fc.assert(
      fc.property(small, small, target, (before, meal, t) => {
        const e = mealEffect(before, add(before, meal), t);
        expect(e.lowGain).toBeCloseTo(meal.lo, 6);
        expect(e.highGain).toBeCloseTo(meal.hi, 6);
      }),
      RUNS,
    );
  });
});

describe('gapCopy properties', () => {
  it('never shows a range that starts at 0 and agrees with the gap', () => {
    fc.assert(
      fc.property(intervalArb(500), target, (eaten, t) => {
        const c = gapCopy(t, eaten);
        expect(c.headline).not.toMatch(ZERO_START);
        expect(c.detail).not.toMatch(ZERO_START);
        expect(c.state === 'BANISHED').toBe(eaten.lo >= t);
        if (c.state === 'BANISHED') expect(c.headline).not.toMatch(/to go/);
        if (c.state === 'HAUNTING') {
          const g = gap(t, eaten);
          const nums = c.headline.match(/\d+/g)!.map(Number);
          const hi = displayHigh(g.hi);
          if (hi > 0) expect(nums[nums.length - 1]).toBe(hi);
        }
        if (c.state === 'LINGERING') expect(c.headline).toMatch(/inside the range/);
      }),
      RUNS,
    );
  });
});
