import type { Grams } from './interval';

export type TargetInput =
  | { kind: 'preset'; grams: 80 | 100 | 120 }
  | { kind: 'custom'; grams: number; weightKg?: number }
  | { kind: 'perKg'; gPerKg: number; weightKg: number }
  | { kind: 'clinician'; grams: number };

export type TargetResult =
  | { ok: true; grams: Grams; notice?: 'LOW_TARGET' }
  | { ok: false; reason: 'ABOVE_MAX' | 'OUT_OF_RANGE' | 'PERKG_RANGE'; maxGrams?: Grams };

export const MAX_G_PER_KG = 2.0;
export const LOW_G_PER_KG = 0.5;
export const PERKG_MIN = 1.2;
export const PERKG_MAX = 1.6;
export const ABSOLUTE_MIN_G = 20;
export const ABSOLUTE_MAX_G = 250;

const isWeight = (w: unknown): w is number => typeof w === 'number' && Number.isFinite(w) && w > 0;
const inAbsoluteRange = (g: number) =>
  Number.isFinite(g) && g >= ABSOLUTE_MIN_G && g <= ABSOLUTE_MAX_G;

/** Apply the g/kg limits for a known weight (non-clinician targets only). */
function withWeight(grams: number, weightKg: number): TargetResult {
  if (!Number.isFinite(grams) || grams <= 0) return { ok: false, reason: 'OUT_OF_RANGE' };
  const max = MAX_G_PER_KG * weightKg;
  if (grams > max) return { ok: false, reason: 'ABOVE_MAX', maxGrams: max };
  if (grams < LOW_G_PER_KG * weightKg) return { ok: true, grams, notice: 'LOW_TARGET' };
  return { ok: true, grams };
}

/**
 * Resolve a daily protein target. Never throws for ordinary user input.
 * With the kidney flag set, only a clinician-provided 20–250 g target is accepted
 * and the g/kg limits are not applied.
 */
export function resolveTarget(
  input: TargetInput,
  ctx: { kidneyFlag: boolean; weightKg?: number },
): TargetResult {
  if (input.kind === 'clinician') {
    return inAbsoluteRange(input.grams)
      ? { ok: true, grams: input.grams }
      : { ok: false, reason: 'OUT_OF_RANGE' };
  }
  if (ctx.kidneyFlag) return { ok: false, reason: 'OUT_OF_RANGE' };

  if (input.kind === 'perKg') {
    if (!isWeight(input.weightKg)) return { ok: false, reason: 'OUT_OF_RANGE' };
    if (!(input.gPerKg >= PERKG_MIN && input.gPerKg <= PERKG_MAX)) {
      return { ok: false, reason: 'PERKG_RANGE' };
    }
    return withWeight(input.gPerKg * input.weightKg, input.weightKg);
  }

  const weight = [input.kind === 'custom' ? input.weightKg : undefined, ctx.weightKg].find(
    isWeight,
  );
  if (weight !== undefined) return withWeight(input.grams, weight);

  if (input.kind === 'preset') return { ok: true, grams: input.grams };
  return inAbsoluteRange(input.grams)
    ? { ok: true, grams: input.grams }
    : { ok: false, reason: 'OUT_OF_RANGE' };
}
