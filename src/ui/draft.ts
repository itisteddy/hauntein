import { interval, type Interval } from '../domain/interval';
import type { FoodItem, FoodSource, LoggedMeal } from '../domain/model';
import { tighten, type PortionChoice } from '../domain/tighten';
import type { FoodCandidate } from '../services/contracts';
import type { Match } from '../services/match';

/** A food in the meal being reviewed. Protein comes only from `match`. */
export interface DraftItem {
  id: string;
  label: string;
  /** Portion range as first estimated (or the exact grams for a hand-added food). */
  original: Interval;
  confidence?: number;
  choice: PortionChoice | null;
  match: Match | null;
  alternatives: Match[];
  /** 'ok' matched, 'none' nothing found, 'error' lookup failed, 'pending' still searching. */
  matchState: 'ok' | 'none' | 'error' | 'pending';
  /** Short status from the last manual search, for example when nothing was found. */
  note?: string;
  source: Extract<FoodSource, 'vision' | 'manual'>;
}

export const newId = () => crypto.randomUUID();

export function draftFromCandidate(c: FoodCandidate): DraftItem {
  return {
    id: newId(),
    label: c.label,
    original: c.portionG,
    confidence: c.confidence,
    choice: null,
    match: null,
    alternatives: [],
    matchState: 'pending',
    source: 'vision',
  };
}

export function draftFromMatch(match: Match, grams: number): DraftItem {
  return {
    id: newId(),
    label: match.description,
    original: interval(grams, grams),
    choice: { kind: 'weighed', grams },
    match,
    alternatives: [],
    matchState: 'ok',
    source: 'manual',
  };
}

export const currentPortion = (item: DraftItem): Interval =>
  item.choice ? tighten(item.original, item.choice) : item.original;

export function toFoodItem(item: DraftItem): FoodItem | null {
  if (!item.match) return null;
  return {
    id: item.id,
    label: item.label,
    fdcId: item.match.fdcId,
    fdcDescription: item.match.description,
    proteinPer100g: item.match.proteinPer100g,
    portionG: currentPortion(item),
    confidence: item.confidence,
    source: item.source,
  };
}

export function mealFrom(items: FoodItem[], now: Date, localDate: string): LoggedMeal {
  return { id: newId(), at: now.toISOString(), localDate, items };
}
