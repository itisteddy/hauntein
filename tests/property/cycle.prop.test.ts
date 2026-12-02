import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { cycleDay, weekdayOf, type Weekday } from '../../src/domain/cycle';

// Feature: ghost-week, Property 10: Cycle day periodicity.
// Validates: Requirement 8.1

const DAY_MS = 86_400_000;
const START = Date.UTC(1990, 0, 1);
const iso = (offsetDays: number) =>
  new Date(START + offsetDays * DAY_MS).toISOString().slice(0, 10);

const dateOffset = fc.integer({ min: 0, max: 365 * 80 });
const weekday = fc.integer({ min: 0, max: 6 }) as fc.Arbitrary<Weekday>;

describe('Property 10: cycle day periodicity', () => {
  it('is in 1..7', () => {
    fc.assert(
      fc.property(dateOffset, weekday, (d, w) => {
        const c = cycleDay(iso(d), w);
        expect(Number.isInteger(c)).toBe(true);
        expect(c).toBeGreaterThanOrEqual(1);
        expect(c).toBeLessThanOrEqual(7);
      }),
      { numRuns: 1000 },
    );
  });

  it('is unchanged by adding 7 days (and any multiple of 7)', () => {
    fc.assert(
      fc.property(dateOffset, weekday, fc.integer({ min: 1, max: 60 }), (d, w, weeks) => {
        expect(cycleDay(iso(d + 7 * weeks), w)).toBe(cycleDay(iso(d), w));
      }),
      { numRuns: 1000 },
    );
  });

  it('is 1 on the dose weekday and advances by one each day', () => {
    fc.assert(
      fc.property(dateOffset, (d) => {
        const w = weekdayOf(iso(d));
        expect(cycleDay(iso(d), w)).toBe(1);
        for (let k = 1; k < 7; k++) expect(cycleDay(iso(d + k), w)).toBe(k + 1);
      }),
      { numRuns: 500 },
    );
  });
});
