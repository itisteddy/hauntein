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

/** Generic preparation and filler words. They never decide a match unless the query has nothing else. */
const GENERIC = new Set([
  'cooked',
  'boiled',
  'roasted',
  'grilled',
  'baked',
  'fried',
  'raw',
  'fresh',
  'plain',
  'sliced',
  'canned',
  'whole',
  'and',
  'with',
  'the',
]);

/** Cooking methods treated as the same thing, for tie-breaks only. */
const METHOD_SYNONYMS: Record<string, string> = {
  cooked: 'cooked',
  boiled: 'cooked',
  roasted: 'cooked',
};

function singular(t: string): string {
  if (t.length > 4 && t.endsWith('ies')) return `${t.slice(0, -3)}y`;
  if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss')) return t.slice(0, -1);
  return t;
}

function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((t) => t.length > 2)
    .map(singular);
}

function method(t: string): string {
  return METHOD_SYNONYMS[t] ?? t;
}

/** Search the bundled curated list (no network). Used by Demo Mode and by manual entry. */
export function curatedSearch(q: string, limit = 5): Match[] {
  const want = tokens(q);
  if (want.length === 0) return [];
  const distinctive = want.filter((t) => !GENERIC.has(t));
  const onlyGeneric = distinctive.length === 0;
  const key = onlyGeneric ? want : distinctive;
  const prep = want.filter((t) => GENERIC.has(t));
  return curatedEntries
    .map((e) => {
      const have = new Set(tokens(e.name));
      const haveMethods = new Set([...have].map(method));
      const main = key.filter((t) => have.has(t)).length;
      const exactPrep = onlyGeneric ? 0 : prep.filter((t) => have.has(t)).length;
      const synPrep = onlyGeneric ? 0 : prep.filter((t) => haveMethods.has(method(t))).length;
      return { e, main, exactPrep, synPrep };
    })
    .filter((x) => x.main > 0)
    .sort(
      (a, b) =>
        b.main - a.main ||
        b.exactPrep - a.exactPrep ||
        b.synPrep - a.synPrep ||
        a.e.id.localeCompare(b.e.id),
    )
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
