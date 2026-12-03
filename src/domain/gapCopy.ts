import { gap as gapOf, ghostState, type GhostState } from './ghost';
import { displayHigh, displayLow, type Interval } from './interval';

export interface GapCopy {
  state: GhostState;
  /** Short line shown next to the meter. Never a range that starts at 0. */
  headline: string;
  /** One or two plain sentences that explain the headline and name the next step. */
  detail: string;
}

/** Whole grams for display, rounded up (it is the high end of the gap). Zero reads "less than 1 g". */
function shortfall(grams: number): string {
  const n = displayHigh(grams);
  return n === 0 ? 'less than 1 g' : `${n} g`;
}

/**
 * The one place that words the gap. Every surface calls this, so the honesty rule reads the same
 * everywhere: Banished only when the LOW estimate reaches the target.
 */
export function gapCopy(target: number, eaten: Interval): GapCopy {
  const state = ghostState(target, eaten);
  if (state === 'BANISHED') {
    return {
      state,
      headline: 'Banished',
      detail: 'Even the low estimate reaches your target.',
    };
  }
  if (state === 'LINGERING') {
    return {
      state,
      headline: 'Your target is inside the range',
      detail: `The low estimate is ${shortfall(target - eaten.lo)} short, the high estimate is already past it. Tighten a portion or add a small protein to banish the ghost.`,
    };
  }
  const g = gapOf(target, eaten);
  const lo = displayLow(g.lo);
  const hi = displayHigh(g.hi);
  const headline =
    hi === 0
      ? 'Less than 1 g to go'
      : lo === 0
        ? `Up to ${hi} g to go`
        : lo === hi
          ? `About ${lo} g to go`
          : `About ${lo}–${hi} g to go`;
  return {
    state,
    headline,
    detail: 'Even the high estimate is short of your target. A small protein snack could help.',
  };
}
