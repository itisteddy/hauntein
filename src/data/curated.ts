import { z } from 'zod';
import raw from './curated-foods.json';
import { interval } from '../domain/interval';
import { suggest, type AppetiteHint, type CuratedFood, type FoodTag } from '../domain/suggest';
import type { Interval } from '../domain/interval';

const TAGS = ['dairy', 'meat', 'fish', 'egg', 'soy', 'nuts', 'gluten', 'plant'] as const;

const entrySchema = z.object({
  id: z.string().min(1),
  fdcId: z.number().int().positive().nullable(),
  dataType: z.string().nullable(),
  name: z.string().min(1),
  proteinPer100g: z.number().finite().min(0).max(100),
  kcalPer100g: z.number().finite().min(0).max(900),
  portionG: z.object({ lo: z.number().min(0), hi: z.number().min(0) }),
  volumeMl: z.number().finite().min(0),
  drinkable: z.boolean(),
  tags: z.array(z.enum(TAGS)),
  /** True only after the entry was checked against FDC with the USDA tools. */
  verified: z.boolean(),
});

export type CuratedEntry = z.infer<typeof entrySchema>;

/** Full file contents, validated at module load. */
export const curatedEntries: readonly CuratedEntry[] = z.array(entrySchema).parse(raw);

/** The curated list in the shape `suggest()` consumes. */
export const curatedFoods: readonly CuratedFood[] = curatedEntries.map((e) => ({
  id: e.id,
  fdcId: e.fdcId,
  name: e.name,
  proteinPer100g: e.proteinPer100g,
  kcalPer100g: e.kcalPer100g,
  portionG: interval(e.portionG.lo, e.portionG.hi),
  volumeMl: e.volumeMl,
  drinkable: e.drinkable,
  tags: e.tags,
}));

/** Gap-closer suggestion from the shipped curated list. */
export function suggestFromCurated(
  gap: Interval,
  excluded: readonly FoodTag[],
  hint: AppetiteHint,
) {
  return suggest(gap, curatedFoods, excluded, hint);
}
