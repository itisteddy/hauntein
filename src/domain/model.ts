import { scale, sum, type Interval } from './interval';
import type { LocalDate, MealLog } from './ghost';
import type { Weekday } from './cycle';
import type { FoodTag } from './suggest';
import type { TargetInput } from './target';

export type Cadence = 'weekly' | 'daily' | 'undisclosed';
export type FoodSource = 'vision' | 'manual' | 'suggestion';

/** Settings kept on the device. There is deliberately no dose amount, strength or time field. */
export interface Settings {
  id: 'singleton';
  acknowledgedDisclaimerAt: string;
  cadence: Cadence;
  /** Weekday of a weekly injection. Only set when cadence is 'weekly'. */
  doseWeekday?: Weekday;
  target?: TargetInput;
  /** Chosen daily protein target. Undefined until the user picks one (or skips). */
  targetGrams?: number;
  kidneyFlag: boolean;
  weightKg?: number;
  excluded: FoodTag[];
  pauseTracking: boolean;
  demo: boolean;
}

export interface FoodItem {
  id: string;
  label: string;
  /** FDC id, or null for an entry from the bundled curated list that is not matched to FDC yet. */
  fdcId: number | null;
  fdcDescription: string;
  proteinPer100g: number;
  portionG: Interval;
  confidence?: number;
  source: FoodSource;
}

/** A logged meal. (Not the domain `MealLog`, which is the per-day summary shape.) */
export interface LoggedMeal {
  id: string;
  at: string;
  localDate: LocalDate;
  items: FoodItem[];
}

export const itemProtein = (item: FoodItem): Interval => scale(item.portionG, item.proteinPer100g);

export const mealProtein = (meal: Pick<LoggedMeal, 'items'>): Interval =>
  sum(meal.items.map(itemProtein));

/** Convert stored meals to the shape the ghost and cycle functions take. */
export function toDayLogs(meals: readonly LoggedMeal[]): MealLog[] {
  return meals.map((m) => ({ id: m.id, day: m.localDate, protein: mealProtein(m) }));
}
