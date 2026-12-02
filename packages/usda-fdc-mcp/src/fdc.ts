import { z } from 'zod';

const BASE_URL = 'https://api.nal.usda.gov/fdc/v1';
const PROTEIN_NUMBER = '203';
const PROTEIN_ID = 1003;
export const DEFAULT_DATA_TYPES = ['Foundation', 'SR Legacy', 'Survey (FNDDS)'] as const;

export interface FoodSummary {
  fdcId: number;
  description: string;
  dataType: string;
  proteinPer100g: number | null;
}

export interface FdcClient {
  searchFoods(query: string, dataType?: string[], pageSize?: number): Promise<FoodSummary[]>;
  /** Null when FDC has no food with this id. */
  getFood(fdcId: number): Promise<FoodSummary | null>;
}

const nutrientSchema = z.object({
  nutrientId: z.number().optional(),
  nutrientNumber: z.union([z.string(), z.number()]).optional(),
  value: z.number().optional(),
  amount: z.number().optional(),
  nutrient: z
    .object({ id: z.number().optional(), number: z.union([z.string(), z.number()]).optional() })
    .optional(),
});

const foodSchema = z.object({
  fdcId: z.number().int(),
  description: z.string(),
  dataType: z.string().optional(),
  foodNutrients: z.array(nutrientSchema).default([]),
});

const searchSchema = z.object({ foods: z.array(foodSchema).default([]) });

/** Protein (nutrient number 203) in g per 100 g, from either the search or the detail shape. */
export function proteinFrom(nutrients: z.infer<typeof nutrientSchema>[]): number | null {
  for (const n of nutrients) {
    const number = n.nutrientNumber ?? n.nutrient?.number;
    const id = n.nutrientId ?? n.nutrient?.id;
    if (String(number) === PROTEIN_NUMBER || id === PROTEIN_ID) {
      const v = n.value ?? n.amount;
      return v !== undefined && Number.isFinite(v) ? v : null;
    }
  }
  return null;
}

function summarize(f: z.infer<typeof foodSchema>): FoodSummary {
  return {
    fdcId: f.fdcId,
    description: f.description,
    dataType: f.dataType ?? 'Unknown',
    proteinPer100g: proteinFrom(f.foodNutrients),
  };
}

export function createFdcClient(opts: { apiKey: string; fetch?: typeof fetch }): FdcClient {
  const doFetch = opts.fetch ?? fetch;
  const headers = { 'x-api-key': opts.apiKey };
  return {
    async searchFoods(query, dataType = [...DEFAULT_DATA_TYPES], pageSize = 10) {
      const url = new URL(`${BASE_URL}/foods/search`);
      url.searchParams.set('query', query);
      url.searchParams.set('dataType', dataType.join(','));
      url.searchParams.set('pageSize', String(pageSize));
      const res = await doFetch(url, { headers });
      if (!res.ok) throw new Error(`FDC search failed with status ${res.status}`);
      return searchSchema.parse(await res.json()).foods.map(summarize);
    },
    async getFood(fdcId) {
      const url = new URL(`${BASE_URL}/food/${encodeURIComponent(String(fdcId))}`);
      url.searchParams.set('nutrients', PROTEIN_NUMBER);
      const res = await doFetch(url, { headers });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`FDC lookup failed with status ${res.status}`);
      return summarize(foodSchema.parse(await res.json()));
    },
  };
}
