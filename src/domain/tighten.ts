import { interval, type Interval } from './interval';

export type PortionChoice =
  { kind: 'size'; size: 'S' | 'M' | 'L' } | { kind: 'weighed'; grams: number };

/**
 * Narrow a portion interval. S/M/L pick the lower/middle/upper third and stay inside
 * the original. A weighed amount is exact and may fall outside the original range.
 */
export function tighten(original: Interval, choice: PortionChoice): Interval {
  if (choice.kind === 'weighed') return interval(choice.grams, choice.grams);
  const { lo, hi } = original;
  const w = hi - lo;
  const clamp = (x: number) => Math.min(hi, Math.max(lo, x));
  const a = clamp(lo + w / 3);
  const b = clamp(lo + (2 * w) / 3);
  switch (choice.size) {
    case 'S':
      return interval(lo, a);
    case 'M':
      return interval(a, b);
    case 'L':
      return interval(b, hi);
  }
}
