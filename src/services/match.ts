import { curatedEntries } from '../data/curated';
import { searchFoods } from './fdc';
import { isDemoMode } from './mode';

/** A food record a logged item can point at. `fdcId` is null for a bundled entry not yet matched to FDC. */
export interface Match {
  fdcId: number | null;
  description: string;
  dataType: string;
  proteinPer100g: number;
}

export function fdcSourceUrl(fdcId: number): string {
  return `https://fdc.nal.usda.gov/food-details/${fdcId}/nutrients`;
}

function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((t) => t.length > 2);
}

/** Search the bundled curated list (no network). Used by Demo Mode and by manual entry. */
export function curatedSearch(q: string, limit = 5): Match[] {
  const want = tokens(q);
  if (want.length === 0) return [];
  return curatedEntries
    .map((e) => {
      const have = new Set(tokens(e.name));
      return { e, score: want.filter((t) => have.has(t)).length };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.e.id.localeCompare(b.e.id))
    .slice(0, limit)
    .map(({ e }) => ({
      fdcId: e.fdcId,
      description: e.name,
      dataType: e.dataType ?? 'Bundled list',
      proteinPer100g: e.proteinPer100g,
    }));
}

/** Up to 5 matches for a food name. In Demo Mode this never touches the network. */
export async function findMatches(q: string, demo: boolean = isDemoMode()): Promise<Match[]> {
  if (demo) return curatedSearch(q);
  return searchFoods(q, { demo: false });
}
