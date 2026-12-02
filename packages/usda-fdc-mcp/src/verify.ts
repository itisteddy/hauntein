import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { z } from 'zod';
import type { FdcClient } from './fdc.js';

/** Largest allowed difference between stored and FDC protein, in grams per 100 g. */
export const PROTEIN_TOLERANCE_G = 0.5;

export interface VerifyRow {
  fdcId: number | null;
  name?: string;
  exists: boolean;
  expectedProtein: number;
  actualProtein: number | null;
  delta: number | null;
  ok: boolean;
}

const entrySchema = z.object({
  fdcId: z.number().int().positive().nullable().optional(),
  name: z.string().optional(),
  proteinPer100g: z.number().finite(),
});
const fileSchema = z.union([z.array(entrySchema), z.object({ foods: z.array(entrySchema) })]);

/** Check each entry's FDC id and stored protein per 100 g against FDC. Entries without an id are not ok. */
export async function verifyFoodList(
  client: FdcClient,
  path: string,
  read: (p: string) => Promise<string> = (p) => readFile(p, 'utf8'),
): Promise<VerifyRow[]> {
  if (extname(path).toLowerCase() !== '.json') throw new Error('path must point to a .json file');
  const parsed = fileSchema.parse(JSON.parse(await read(resolve(path))));
  const entries = Array.isArray(parsed) ? parsed : parsed.foods;
  const rows: VerifyRow[] = [];
  for (const e of entries) {
    const base = { fdcId: e.fdcId ?? null, name: e.name, expectedProtein: e.proteinPer100g };
    if (e.fdcId == null) {
      rows.push({ ...base, exists: false, actualProtein: null, delta: null, ok: false });
      continue;
    }
    const food = await client.getFood(e.fdcId);
    const actual = food?.proteinPer100g ?? null;
    const delta = actual === null ? null : Math.round((e.proteinPer100g - actual) * 1000) / 1000;
    rows.push({
      ...base,
      exists: food !== null,
      actualProtein: actual,
      delta,
      ok: food !== null && delta !== null && Math.abs(delta) <= PROTEIN_TOLERANCE_G,
    });
  }
  return rows;
}
