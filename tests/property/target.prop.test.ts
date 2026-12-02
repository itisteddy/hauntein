import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { resolveTarget, type TargetInput } from '../../src/domain/target';

const RUNS = { numRuns: 500 };
const weight = fc.double({ min: 30, max: 300, noNaN: true });
const grams = fc.double({ min: -10, max: 700, noNaN: true });

const nonClinician = (w: number): fc.Arbitrary<TargetInput> =>
  fc.oneof(
    fc
      .constantFrom<80 | 100 | 120>(80, 100, 120)
      .map((g) => ({ kind: 'preset', grams: g }) as TargetInput),
    grams.map((g) => ({ kind: 'custom', grams: g }) as TargetInput),
    grams.map((g) => ({ kind: 'custom', grams: g, weightKg: w }) as TargetInput),
    fc
      .double({ min: 0, max: 4, noNaN: true })
      .map((r) => ({ kind: 'perKg', gPerKg: r, weightKg: w }) as TargetInput),
  );

describe('resolveTarget properties', () => {
  // Feature: nutrition-engine, Property 7: Target guardrails — Validates: 2.3, 2.4, 2.7
  it('Property 7: with a known weight, never ok above 2.0 g/kg; LOW_TARGET exactly below 0.5 g/kg', () => {
    const cases = weight.chain((w) => fc.tuple(fc.constant(w), nonClinician(w)));
    fc.assert(
      fc.property(cases, ([w, input]) => {
        // Weight is known either through the input itself or through the context.
        const r = resolveTarget(input, { kidneyFlag: false, weightKg: w });
        if (r.ok) {
          expect(r.grams).toBeLessThanOrEqual(2.0 * w);
          expect(r.notice === 'LOW_TARGET').toBe(r.grams < 0.5 * w);
        } else if (r.reason === 'ABOVE_MAX') {
          expect(r.maxGrams).toBe(2.0 * w);
        }
      }),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 7: Target guardrails — Validates: 2.3
  it('Property 7: grams above 2.0 g/kg are rejected with the maximum', () => {
    fc.assert(
      fc.property(weight, fc.double({ min: 1.0001, max: 5, noNaN: true }), (w, k) => {
        const g = 2.0 * w * k;
        const r = resolveTarget({ kind: 'custom', grams: g }, { kidneyFlag: false, weightKg: w });
        expect(r).toEqual({ ok: false, reason: 'ABOVE_MAX', maxGrams: 2.0 * w });
      }),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 7: Target guardrails — Validates: 2.2
  it('Property 7: per-kg 1.2–1.6 returns grams = rate × weight', () => {
    fc.assert(
      fc.property(weight, fc.double({ min: 1.2, max: 1.6, noNaN: true }), (w, r) => {
        const res = resolveTarget({ kind: 'perKg', gPerKg: r, weightKg: w }, { kidneyFlag: false });
        expect(res).toMatchObject({ ok: true, grams: r * w });
      }),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 7: Target guardrails — Validates: 2.5
  it('Property 7: without weight, custom grams are accepted iff in [20, 250]', () => {
    fc.assert(
      fc.property(fc.double({ min: -50, max: 400, noNaN: true }), (g) => {
        const r = resolveTarget({ kind: 'custom', grams: g }, { kidneyFlag: false });
        expect(r.ok).toBe(g >= 20 && g <= 250);
      }),
      RUNS,
    );
  });

  // Feature: nutrition-engine, Property 7: Target guardrails — Validates: 2.6
  it('Property 7: with the kidney flag, only clinician grams in [20, 250] are ok', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.constant(undefined), weight),
        fc.double({ min: -50, max: 400, noNaN: true }),
        (w, g) => {
          const ctx = { kidneyFlag: true, weightKg: w };
          expect(resolveTarget({ kind: 'clinician', grams: g }, ctx).ok).toBe(g >= 20 && g <= 250);
          const wk = w ?? 70;
          for (const input of [
            { kind: 'preset', grams: 100 },
            { kind: 'custom', grams: g },
            { kind: 'perKg', gPerKg: 1.4, weightKg: wk },
          ] as TargetInput[]) {
            expect(resolveTarget(input, ctx).ok).toBe(false);
          }
        },
      ),
      RUNS,
    );
  });
});
