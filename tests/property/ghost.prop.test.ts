import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { eatenForDay, gap, ghostState, type MealLog } from '../../src/domain/ghost';
import { contains, sum, width } from '../../src/domain/interval';
import { tighten } from '../../src/domain/tighten';
import { intervalArb } from '../support/arb';

const RUNS = { numRuns: 500 };
const target = fc.double({ min: 0, max: 20_000, noNaN: true });

describe('ghost properties', () => {
  // Feature: nutrition-engine, Property 4: Gap correctness — Validates: 6.3
  it('Property 4: gap = [max(0, t − hi), max(0, t − lo)] with 0 ≤ lo ≤ hi', () => {
    fc.assert(
      fc.property(target, intervalArb(), (t, e) => {
        const g = gap(t, e);
        expect(g.lo).toBe(Math.max(0, t - e.hi));
        expect(g.hi).toBe(Math.max(0, t - e.lo));
        expect(g.lo).toBeGreaterThanOrEqual(0);
        expect(g.lo).toBeLessThanOrEqual(g.hi);
      }),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 5: Ghost state partition — Validates: 6.2
  it('Property 5: exactly one state holds; BANISHED ⇔ gap.hi = 0', () => {
    fc.assert(
      fc.property(target, intervalArb(), (t, e) => {
        const holds = {
          BANISHED: e.lo >= t,
          HAUNTING: !(e.lo >= t) && e.hi < t,
          LINGERING: !(e.lo >= t) && !(e.hi < t),
        };
        const s = ghostState(t, e);
        expect(Object.values(holds).filter(Boolean)).toHaveLength(1);
        expect(holds[s]).toBe(true);
        expect(s === 'BANISHED').toBe(gap(t, e).hi === 0);
      }),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 4: Gap correctness — Validates: 6.1
  it('eatenForDay equals the sum of that day only', () => {
    const logArb = fc.record({
      id: fc.uuid(),
      day: fc.constantFrom('2026-01-05', '2026-01-06', '2026-01-07'),
      protein: intervalArb(500),
    });
    fc.assert(
      fc.property(
        fc.array(logArb, { maxLength: 15 }),
        fc.constantFrom('2026-01-05', '2026-01-06', '2026-01-08'),
        (logs: MealLog[], day) => {
          const expected = sum(logs.filter((l) => l.day === day).map((l) => l.protein));
          expect(eatenForDay(logs, day)).toEqual(expected);
        },
      ),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 6: Tightening never widens — Validates: 5.3
  it('Property 6: S/M/L results stay inside the original and are at most a third as wide', () => {
    fc.assert(
      fc.property(intervalArb(), fc.constantFrom('S', 'M', 'L'), (o, size) => {
        const t = tighten(o, { kind: 'size', size });
        expect(contains(o, t)).toBe(true);
        expect(width(t)).toBeLessThanOrEqual(width(o) / 3 + 1e-9);
        expect(width(t)).toBeLessThanOrEqual(width(o));
      }),
      { numRuns: 1000 },
    );
  });

  // Feature: nutrition-engine, Property 6: Tightening never widens — Validates: 5.4
  it('weighed amounts are exact, even outside the original', () => {
    fc.assert(
      fc.property(intervalArb(), fc.double({ min: 0, max: 20_000, noNaN: true }), (o, g) => {
        expect(tighten(o, { kind: 'weighed', grams: g })).toEqual({ lo: g, hi: g });
      }),
      RUNS,
    );
  });
});
