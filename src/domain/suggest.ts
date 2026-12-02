import { scale, sum, interval, type Interval } from './interval';

export type FoodTag = 'dairy' | 'meat' | 'fish' | 'egg' | 'soy' | 'nuts' | 'gluten' | 'plant';
export type AppetiteHint = 'SMALL' | 'NORMAL' | 'LARGE';

export interface CuratedFood {
  id: string;
  /** FDC id when known. Null until the entry has been matched to an FDC record. */
  fdcId: number | null;
  name: string;
  proteinPer100g: number;
  kcalPer100g: number;
  portionG: Interval;
  volumeMl: number;
  drinkable: boolean;
  tags: FoodTag[];
}

export interface Suggestion {
  foods: CuratedFood[];
  protein: Interval;
  partial: boolean;
}

interface Candidate {
  foods: CuratedFood[];
  protein: Interval;
  volume: number;
  nonDrinkable: number;
  density: number; // protein (low end) per 100 kcal
}

const cmp = (a: number, b: number) => (a < b ? -1 : a > b ? 1 : 0);
const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function foodOrder(a: CuratedFood, b: CuratedFood): number {
  return cmpStr(a.id, b.id) || cmp(a.fdcId ?? 0, b.fdcId ?? 0) || cmpStr(a.name, b.name);
}

function makeCandidate(foods: CuratedFood[]): Candidate {
  const protein = sum(foods.map((f) => scale(f.portionG, f.proteinPer100g)));
  const kcal = foods.reduce(
    (s, f) => s + (f.kcalPer100g * (f.portionG.lo + f.portionG.hi)) / 200,
    0,
  );
  return {
    foods,
    protein,
    volume: foods.reduce((s, f) => s + f.volumeMl, 0),
    nonDrinkable: foods.filter((f) => !f.drinkable).length,
    density: kcal > 0 ? (protein.lo / kcal) * 100 : protein.lo > 0 ? Infinity : 0,
  };
}

function tieBreak(a: Candidate, b: Candidate): number {
  for (let i = 0; i < Math.max(a.foods.length, b.foods.length); i++) {
    const x = a.foods[i];
    const y = b.foods[i];
    if (!x) return -1;
    if (!y) return 1;
    const c = foodOrder(x, y);
    if (c) return c;
  }
  return 0;
}

/**
 * Pick up to three curated foods whose summed LOW protein covers gap.hi.
 * Ranking among covering combinations: (SMALL hint only) fewest non-drinkable foods,
 * then lowest total volume, then highest protein per 100 kcal, then food ids.
 * With no covering combination, returns the highest summed low protein, `partial: true`.
 * Returns null for a zero gap or when no food is allowed.
 */
export function suggest(
  gapInterval: Interval,
  foods: readonly CuratedFood[],
  excluded: readonly FoodTag[],
  hint: AppetiteHint,
): Suggestion | null {
  if (gapInterval.hi === 0) return null;
  const allowed = foods.filter((f) => !f.tags.some((t) => excluded.includes(t))).sort(foodOrder);
  if (allowed.length === 0) return null;

  const small = hint === 'SMALL';
  const rank = (a: Candidate, b: Candidate) =>
    (small ? cmp(a.nonDrinkable, b.nonDrinkable) : 0) ||
    cmp(a.volume, b.volume) ||
    cmp(b.density, a.density) ||
    tieBreak(a, b);
  const partialRank = (a: Candidate, b: Candidate) => cmp(b.protein.lo, a.protein.lo) || rank(a, b);

  let bestCover: Candidate | null = null;
  let bestPartial: Candidate | null = null;
  const consider = (combo: CuratedFood[]) => {
    const c = makeCandidate(combo);
    if (c.protein.lo >= gapInterval.hi) {
      if (!bestCover || rank(c, bestCover) < 0) bestCover = c;
    } else if (!bestPartial || partialRank(c, bestPartial) < 0) {
      bestPartial = c;
    }
  };

  const n = allowed.length;
  for (let i = 0; i < n; i++) {
    consider([allowed[i]]);
    for (let j = i + 1; j < n; j++) {
      consider([allowed[i], allowed[j]]);
      for (let k = j + 1; k < n; k++) consider([allowed[i], allowed[j], allowed[k]]);
    }
  }

  const pick = (bestCover ?? bestPartial) as Candidate | null;
  if (!pick) return null;
  return {
    foods: pick.foods,
    protein: interval(pick.protein.lo, pick.protein.hi),
    partial: bestCover === null,
  };
}
