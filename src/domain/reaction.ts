import { gap as gapOf, ghostState, type GhostState } from './ghost';
import { displayHigh, displayLow, type Interval } from './interval';

export type ReactionKind = 'BANISHED_BY_MEAL' | 'BIG' | 'SOME' | 'CALM';

export interface MealEffect {
  stateBefore: GhostState;
  stateAfter: GhostState;
  /** Grams the LOW end of eaten protein moved because of the meal. */
  lowGain: number;
  /** Grams the HIGH end moved. */
  highGain: number;
  /**
   * Fraction (0..1) of the prior low-end gap that the low-end gain closed.
   * 1 when the gap was already 0 or the meal banished the ghost.
   */
  share: number;
  kind: ReactionKind;
}

/** Below this share of the prior low-end gap, the reaction is calm. */
export const CALM_SHARE = 0.15;
/** At or above this share the reaction is big. */
export const BIG_SHARE = 0.5;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** How the day moved, measured on the LOW end. `before` and `after` are today's eaten intervals. */
export function mealEffect(before: Interval, after: Interval, target: number): MealEffect {
  const stateBefore = ghostState(target, before);
  const stateAfter = ghostState(target, after);
  const lowGain = after.lo - before.lo;
  const highGain = after.hi - before.hi;
  const priorLowGap = gapOf(target, before).hi; // target − before.lo, floored at 0
  const banishedNow = stateBefore !== 'BANISHED' && stateAfter === 'BANISHED';
  const share = banishedNow || priorLowGap === 0 ? 1 : clamp01(lowGain / priorLowGap);

  let kind: ReactionKind;
  if (banishedNow) kind = 'BANISHED_BY_MEAL';
  else if (stateBefore === 'BANISHED' || lowGain <= 0 || share < CALM_SHARE) kind = 'CALM';
  else if (share >= BIG_SHARE) kind = 'BIG';
  else kind = 'SOME';

  return { stateBefore, stateAfter, lowGain, highGain, share, kind };
}

/** "Counted the low end: +32 g. Could be up to +48 g." One figure when both round the same. */
export function reactionLine(effect: Pick<MealEffect, 'lowGain' | 'highGain'>): string {
  const lo = Math.max(0, displayLow(effect.lowGain));
  const hi = Math.max(lo, displayHigh(effect.highGain));
  return lo === hi
    ? `Counted the low end: +${lo} g.`
    : `Counted the low end: +${lo} g. Could be up to +${hi} g.`;
}
