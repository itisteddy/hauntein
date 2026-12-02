import { describe, expect, it } from 'vitest';
import { resolveTarget } from '../../src/domain/target';

const none = { kidneyFlag: false };

describe('resolveTarget', () => {
  it.each([80, 100, 120] as const)('accepts preset %i g without weight', (g) => {
    expect(resolveTarget({ kind: 'preset', grams: g }, none)).toEqual({ ok: true, grams: g });
  });

  it('applies g/kg limits to presets when weight is known', () => {
    expect(
      resolveTarget({ kind: 'preset', grams: 120 }, { kidneyFlag: false, weightKg: 55 }),
    ).toEqual({
      ok: false,
      reason: 'ABOVE_MAX',
      maxGrams: 110,
    });
    expect(
      resolveTarget({ kind: 'preset', grams: 80 }, { kidneyFlag: false, weightKg: 200 }),
    ).toEqual({
      ok: true,
      grams: 80,
      notice: 'LOW_TARGET',
    });
  });

  it('custom without weight: 20–250 inclusive', () => {
    for (const g of [20, 250, 99.5])
      expect(resolveTarget({ kind: 'custom', grams: g }, none).ok).toBe(true);
    for (const g of [19.9, 250.1, 0, -5, NaN, Infinity]) {
      expect(resolveTarget({ kind: 'custom', grams: g }, none)).toEqual({
        ok: false,
        reason: 'OUT_OF_RANGE',
      });
    }
  });

  it('custom with weight: rejects above 2.0 g/kg, notices below 0.5 g/kg', () => {
    const ctx = { kidneyFlag: false, weightKg: 70 };
    expect(resolveTarget({ kind: 'custom', grams: 140 }, ctx)).toEqual({ ok: true, grams: 140 });
    expect(resolveTarget({ kind: 'custom', grams: 140.5 }, ctx)).toEqual({
      ok: false,
      reason: 'ABOVE_MAX',
      maxGrams: 140,
    });
    expect(resolveTarget({ kind: 'custom', grams: 35 }, ctx)).toEqual({ ok: true, grams: 35 });
    expect(resolveTarget({ kind: 'custom', grams: 34 }, ctx)).toEqual({
      ok: true,
      grams: 34,
      notice: 'LOW_TARGET',
    });
  });

  it('custom weight on the input overrides nothing when context weight is missing', () => {
    expect(resolveTarget({ kind: 'custom', grams: 300, weightKg: 100 }, none)).toEqual({
      ok: false,
      reason: 'ABOVE_MAX',
      maxGrams: 200,
    });
  });

  it('perKg: 1.2–1.6 returns grams, other rates are PERKG_RANGE', () => {
    expect(resolveTarget({ kind: 'perKg', gPerKg: 1.5, weightKg: 80 }, none)).toEqual({
      ok: true,
      grams: 120,
    });
    expect(resolveTarget({ kind: 'perKg', gPerKg: 1.1, weightKg: 80 }, none)).toEqual({
      ok: false,
      reason: 'PERKG_RANGE',
    });
    expect(resolveTarget({ kind: 'perKg', gPerKg: 1.7, weightKg: 80 }, none)).toEqual({
      ok: false,
      reason: 'PERKG_RANGE',
    });
    expect(resolveTarget({ kind: 'perKg', gPerKg: 1.4, weightKg: 0 }, none)).toEqual({
      ok: false,
      reason: 'OUT_OF_RANGE',
    });
  });

  it('kidney flag: only clinician 20–250 is accepted, no g/kg clamps', () => {
    const ctx = { kidneyFlag: true, weightKg: 50 };
    expect(resolveTarget({ kind: 'clinician', grams: 200 }, ctx)).toEqual({ ok: true, grams: 200 });
    expect(resolveTarget({ kind: 'clinician', grams: 20 }, ctx)).toEqual({ ok: true, grams: 20 });
    expect(resolveTarget({ kind: 'clinician', grams: 19 }, ctx).ok).toBe(false);
    expect(resolveTarget({ kind: 'clinician', grams: 251 }, ctx).ok).toBe(false);
    expect(resolveTarget({ kind: 'preset', grams: 100 }, ctx).ok).toBe(false);
    expect(resolveTarget({ kind: 'custom', grams: 100 }, ctx).ok).toBe(false);
    expect(resolveTarget({ kind: 'perKg', gPerKg: 1.4, weightKg: 70 }, ctx).ok).toBe(false);
  });
});
