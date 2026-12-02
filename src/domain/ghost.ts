import { interval, sum, type Interval } from './interval';

export type GhostState = 'BANISHED' | 'LINGERING' | 'HAUNTING';

/** Local calendar day, "YYYY-MM-DD". The caller supplies it; the domain never reads the clock. */
export type LocalDate = string;

export interface MealLog {
  id: string;
  day: LocalDate;
  /** Protein for the whole meal, already summed from its food items. */
  protein: Interval;
}

export function eatenForDay(logs: readonly MealLog[], day: LocalDate): Interval {
  return sum(logs.filter((l) => l.day === day).map((l) => l.protein));
}

/** Remaining protein: [max(0, target − eaten.hi), max(0, target − eaten.lo)]. */
export function gap(target: number, eaten: Interval): Interval {
  return interval(Math.max(0, target - eaten.hi), Math.max(0, target - eaten.lo));
}

export function ghostState(target: number, eaten: Interval): GhostState {
  if (eaten.lo >= target) return 'BANISHED';
  if (eaten.hi < target) return 'HAUNTING';
  return 'LINGERING';
}
