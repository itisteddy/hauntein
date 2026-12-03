import { describe, expect, it } from 'vitest';
import { SAMPLE_MEALS } from '../../src/demo/samples';
import { curatedEntries } from '../../src/data/curated';
import { curatedSearch } from '../../src/services/match';
import { scale, sum } from '../../src/domain/interval';

const EXPECTED: Record<string, string> = {
  'Greek yogurt': 'greek-yogurt-nonfat',
  'Hard-boiled egg': 'egg-boiled',
  'Canned tuna': 'tuna-canned-water',
  'Roasted chicken breast': 'chicken-breast-roasted',
  'Cooked lentils': 'lentils-cooked',
  'Cooked salmon': 'salmon-cooked',
  'Cottage cheese': 'cottage-cheese-lowfat',
};

const byId = (id: string) => curatedEntries.find((e) => e.id === id)!;
const firstId = (q: string) => {
  const d = curatedSearch(q)[0]?.description;
  return curatedEntries.find((e) => e.name === d)?.id;
};

describe('curatedSearch', () => {
  it('matches every Demo Mode label to the expected food first', () => {
    for (const meal of SAMPLE_MEALS) {
      for (const item of meal.items) {
        expect(EXPECTED[item.label], `no expectation for ${item.label}`).toBeDefined();
        expect(firstId(item.label), item.label).toBe(EXPECTED[item.label]);
      }
    }
  });

  it('maps "Cooked lentils" to "Lentils, boiled"', () => {
    expect(curatedSearch('Cooked lentils')[0].description).toBe('Lentils, boiled');
    expect(firstId('lentil')).toBe('lentils-cooked');
    expect(firstId('eggs')).toBe('egg-boiled');
  });

  it('returns at most 5 results, deterministically', () => {
    expect(curatedSearch('cooked').length).toBeLessThanOrEqual(5);
    expect(curatedSearch('cooked')).toEqual(curatedSearch('cooked'));
    expect(curatedSearch('cooked').length).toBeGreaterThan(0);
  });

  it('keeps each demo sample protein range inside bounds from the expected foods', () => {
    for (const meal of SAMPLE_MEALS) {
      const got = sum(
        meal.items.map((i) => scale(i.portionG, curatedSearch(i.label)[0].proteinPer100g)),
      );
      const want = sum(
        meal.items.map((i) => scale(i.portionG, byId(EXPECTED[i.label]).proteinPer100g)),
      );
      expect(got.lo).toBeCloseTo(want.lo, 6);
      expect(got.hi).toBeCloseTo(want.hi, 6);
      expect(got.hi).toBeGreaterThan(got.lo);
      expect(got.hi).toBeLessThan(80);
    }
    const lentils = scale({ lo: 100, hi: 180 }, byId('lentils-cooked').proteinPer100g);
    expect(lentils.lo).toBeCloseTo(9.02, 1);
    expect(lentils.hi).toBeCloseTo(16.2, 1);
  });
});
