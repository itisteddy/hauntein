import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { curatedEntries } from '../../src/data/curated';
import { curatedSearch } from '../../src/services/match';

const GENERIC = [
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
  'with',
  'the',
];
const STOP = new Set([...GENERIC, 'and']);
const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((t) => t.length > 2);

/** Number of distinctive query words found in an entry name (plural-insensitive). */
const sing = (t: string) =>
  t.endsWith('s') && !t.endsWith('ss') && t.length > 3 ? t.slice(0, -1) : t;
function distinctiveScore(q: string, name: string): number {
  const have = new Set(words(name).map(sing));
  return words(q)
    .filter((t) => !STOP.has(t))
    .map(sing)
    .filter((t) => have.has(t)).length;
}

describe('curatedSearch properties', () => {
  it('adding generic words does not change the first result when the distinctive words single out one food', () => {
    const distinctive = [...new Set(curatedEntries.flatMap((e) => words(e.name)))].filter(
      (t) => !STOP.has(t),
    );
    fc.assert(
      fc.property(
        fc.subarray(distinctive, { minLength: 1, maxLength: 3 }),
        fc.subarray(GENERIC, { minLength: 1, maxLength: 3 }),
        (dw, gw) => {
          const q = dw.join(' ');
          const scores = curatedEntries
            .map((e) => distinctiveScore(q, e.name))
            .sort((a, b) => b - a);
          fc.pre(scores[0] > 0 && scores[0] > scores[1]);
          const base = curatedSearch(q)[0].description;
          expect(curatedSearch(`${gw.join(' ')} ${q}`)[0].description).toBe(base);
          expect(curatedSearch(`${q} ${gw.join(' ')}`)[0].description).toBe(base);
        },
      ),
      { numRuns: 300 },
    );
  });

  it('a generic word never lifts a food that lacks the distinctive word above one that has it', () => {
    const distinctive = [...new Set(curatedEntries.flatMap((e) => words(e.name)))].filter(
      (t) => !STOP.has(t),
    );
    fc.assert(
      fc.property(fc.constantFrom(...distinctive), fc.constantFrom(...GENERIC), (w, g) => {
        const top = curatedSearch(`${g} ${w}`)[0];
        expect(distinctiveScore(w, top.description)).toBeGreaterThan(0);
      }),
    );
  });
});
