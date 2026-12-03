import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import {
  add,
  contains,
  display,
  displayHigh,
  displayLow,
  fogLevel,
  scale,
  sum,
  width,
  interval,
} from '../../src/domain/interval';
import { ghostState } from '../../src/domain/ghost';
import { tighten } from '../../src/domain/tighten';
import { intervalArb } from '../support/arb';

const RUNS = { numRuns: 1000 };
const EPS = 1e-9;
const valid = (a: { lo: number; hi: number }) =>
  Number.isFinite(a.lo) && Number.isFinite(a.hi) && a.lo >= 0 && a.lo <= a.hi;

describe('interval properties', () => {
  // Feature: nutrition-engine, Property 1: Interval invariant — Validates: 5.1
  it('Property 1: every returned Interval has 0 ≤ lo ≤ hi and is finite', () => {
    fc.assert(
      fc.property(
        intervalArb(),
        intervalArb(),
        fc.double({ min: 0, max: 100, noNaN: true }),
        (a, b, p) => {
          expect(valid(add(a, b))).toBe(true);
          expect(valid(sum([a, b]))).toBe(true);
          expect(valid(scale(a, p))).toBe(true);
          expect(valid(tighten(a, { kind: 'size', size: 'S' }))).toBe(true);
        },
      ),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 1: Interval invariant — Validates: 5.1
  it('Property 1: the constructor rejects every invalid pair', () => {
    fc.assert(
      fc.property(fc.double(), fc.double(), (lo, hi) => {
        const ok = Number.isFinite(lo) && Number.isFinite(hi) && lo >= 0 && lo <= hi;
        if (ok) expect(interval(lo, hi)).toEqual({ lo, hi });
        else expect(() => interval(lo, hi)).toThrow(RangeError);
      }),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 2: Sum is bound-wise — Validates: 5.6, 6.1
  it('Property 2: sum adds lower and upper bounds, is order-independent, and empty is [0,0]', () => {
    expect(sum([])).toEqual({ lo: 0, hi: 0 });
    fc.assert(
      fc.property(fc.array(intervalArb(), { maxLength: 20 }), (xs) => {
        const s = sum(xs);
        const lo = xs.reduce((t, x) => t + x.lo, 0);
        const hi = xs.reduce((t, x) => t + x.hi, 0);
        expect(Math.abs(s.lo - lo)).toBeLessThanOrEqual(EPS);
        expect(Math.abs(s.hi - hi)).toBeLessThanOrEqual(EPS);
        const r = sum([...xs].reverse());
        expect(Math.abs(r.lo - s.lo)).toBeLessThanOrEqual(EPS);
        expect(Math.abs(r.hi - s.hi)).toBeLessThanOrEqual(EPS);
      }),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 2: Sum is bound-wise — Validates: 5.6, 6.1
  it('Property 2: add is commutative and associative', () => {
    fc.assert(
      fc.property(intervalArb(), intervalArb(), intervalArb(), (a, b, c) => {
        const ab = add(a, b);
        const ba = add(b, a);
        expect(ab).toEqual(ba);
        const l = add(add(a, b), c);
        const r = add(a, add(b, c));
        expect(Math.abs(l.lo - r.lo)).toBeLessThanOrEqual(EPS);
        expect(Math.abs(l.hi - r.hi)).toBeLessThanOrEqual(EPS);
      }),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 3: Scaling monotonicity — Validates: 5.7
  it('Property 3: scale is [lo·p/100, hi·p/100] and monotone in p', () => {
    fc.assert(
      fc.property(
        intervalArb(),
        fc.double({ min: 0, max: 100, noNaN: true }),
        fc.double({ min: 0, max: 100, noNaN: true }),
        (x, a, b) => {
          const [p1, p2] = a <= b ? [a, b] : [b, a];
          const s1 = scale(x, p1);
          const s2 = scale(x, p2);
          expect(s1).toEqual({ lo: (x.lo * p1) / 100, hi: (x.hi * p1) / 100 });
          expect(s1.lo).toBeLessThanOrEqual(s2.lo);
          expect(s1.hi).toBeLessThanOrEqual(s2.hi);
        },
      ),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 11: Display rounding (revised by R-K) — Validates: 5.2, 8.1, 8.2
  it('Property 11: display contains the exact range, at most 1 g wider per side, single value iff floor(lo) = ceil(hi)', () => {
    fc.assert(
      fc.property(intervalArb(), (a) => {
        const text = display(a);
        const single = /^(\d+) g$/.exec(text);
        const range = /^(\d+)–(\d+) g$/.exec(text);
        expect(single !== null || range !== null).toBe(true);
        const lo = Number(single ? single[1] : range![1]);
        const hi = Number(single ? single[1] : range![2]);
        expect(Number.isInteger(lo) && Number.isInteger(hi)).toBe(true);
        expect(lo).toBeLessThanOrEqual(hi);
        expect(lo).toBeLessThanOrEqual(a.lo);
        expect(hi).toBeGreaterThanOrEqual(a.hi - EPS);
        expect(a.lo - lo).toBeLessThan(1);
        expect(hi - a.hi).toBeLessThan(1 + EPS);
        expect(single !== null).toBe(lo === hi);
        expect(lo).toBe(displayLow(a.lo));
        expect(hi).toBe(displayHigh(a.hi));
      }),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 14: Banished and the printed low end — Validates: 8.4, 8.5
  it('Property 14: with an integer target, Banished iff the printed low end reaches it', () => {
    fc.assert(
      fc.property(intervalArb(500), fc.integer({ min: 20, max: 250 }), (eaten, t) => {
        expect(ghostState(t, eaten) === 'BANISHED').toBe(eaten.lo >= t);
        if (ghostState(t, eaten) === 'BANISHED') expect(displayLow(eaten.lo)).toBeGreaterThanOrEqual(t);
        if (displayLow(eaten.lo) >= t) expect(ghostState(t, eaten)).toBe('BANISHED');
      }),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 1: Interval invariant — Validates: 5.1, 5.5
  it('fogLevel stays within 0..1 and width is hi − lo', () => {
    fc.assert(
      fc.property(intervalArb(), (a) => {
        const f = fogLevel(a);
        expect(f).toBeGreaterThanOrEqual(0);
        expect(f).toBeLessThanOrEqual(1);
        expect(width(a)).toBe(a.hi - a.lo);
        expect(contains(a, a)).toBe(true);
      }),
      RUNS,
    );
  });
});
