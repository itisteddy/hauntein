/** Protein quantities in grams. Floats; rounding happens only in `display`. */
export type Grams = number;

/** Closed range of grams with the invariant 0 ≤ lo ≤ hi, both finite. */
export interface Interval {
  lo: Grams;
  hi: Grams;
}

/** Construct an Interval. Throws RangeError on NaN, non-finite, negative or lo > hi. */
export function interval(lo: number, hi: number): Interval {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
    throw new RangeError(`Interval bounds must be finite numbers (got ${lo}, ${hi})`);
  }
  if (lo < 0 || hi < 0) {
    throw new RangeError(`Interval bounds must be non-negative (got ${lo}, ${hi})`);
  }
  if (lo > hi) {
    throw new RangeError(`Interval lo must not exceed hi (got ${lo}, ${hi})`);
  }
  return { lo, hi };
}

export function add(a: Interval, b: Interval): Interval {
  return interval(a.lo + b.lo, a.hi + b.hi);
}

/** Bound-wise sum. The sum of no intervals is [0, 0]. */
export function sum(xs: readonly Interval[]): Interval {
  let lo = 0;
  let hi = 0;
  for (const x of xs) {
    lo += x.lo;
    hi += x.hi;
  }
  return interval(lo, hi);
}

/** Protein for a portion: portion × proteinPer100g / 100. */
export function scale(portion: Interval, per100g: number): Interval {
  if (!Number.isFinite(per100g) || per100g < 0) {
    throw new RangeError(`proteinPer100g must be a finite number ≥ 0 (got ${per100g})`);
  }
  return interval((portion.lo * per100g) / 100, (portion.hi * per100g) / 100);
}

/** True when `inner` lies within `outer` (bounds inclusive). */
export function contains(outer: Interval, inner: Interval): boolean {
  return outer.lo <= inner.lo && inner.hi <= outer.hi;
}

export function width(a: Interval): number {
  return a.hi - a.lo;
}

/** Uncertainty, (hi − lo) / max(hi, 1), clamped to 0..1. */
export function fogLevel(a: Interval): number {
  const f = (a.hi - a.lo) / Math.max(a.hi, 1);
  return Math.min(1, Math.max(0, f));
}

/** Float noise below this (grams) is ignored when rounding a high end up. */
const NOISE = 1e-9;

/**
 * Whole grams for a low end or a counted low end: floor, with no snap. `ghostState` compares the
 * exact low end, so 33.99999999999999 against 34 g is Lingering and must print 33, and
 * 34.00000000000001 prints 34. A floored low end at or above an integer target is always Banished.
 */
export function displayLow(lo: number): number {
  return Math.floor(lo);
}

/**
 * Whole grams for a high end: ceil. A value within 1e-9 above an integer (34.00000000000001 from
 * multiplication noise) counts as that integer, so it prints 34 and not 35. A high end is never
 * compared with a target to decide a state, so this cannot disagree with the ghost.
 */
export function displayHigh(hi: number): number {
  const r = Math.round(hi);
  return hi > r && hi - r < NOISE ? r : Math.ceil(hi);
}

/** Whole-gram display that contains the exact range: "20 g" when floor(lo) = ceil(hi), else "18–27 g". */
export function display(a: Interval): string {
  const lo = displayLow(a.lo);
  const hi = displayHigh(a.hi);
  return lo === hi ? `${lo} g` : `${lo}–${hi} g`;
}
