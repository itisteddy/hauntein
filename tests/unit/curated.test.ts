import { describe, expect, it } from 'vitest';
import { curatedEntries, curatedFoods, suggestFromCurated } from '../../src/data/curated';
import { interval } from '../../src/domain/interval';

describe('curated-foods.json', () => {
  it('has 25–40 entries with unique ids', () => {
    expect(curatedEntries.length).toBeGreaterThanOrEqual(25);
    expect(curatedEntries.length).toBeLessThanOrEqual(40);
    expect(new Set(curatedEntries.map((e) => e.id)).size).toBe(curatedEntries.length);
  });

  it('marks every entry verified with a positive fdcId and a dataType (FDC pass, task 3.2)', () => {
    for (const e of curatedEntries) {
      expect(e.verified, e.id).toBe(true);
      expect(e.fdcId, e.id).toBeGreaterThan(0);
      expect(e.dataType, e.id).not.toBeNull();
    }
  });

  it('records dataType whenever it records an fdcId', () => {
    for (const e of curatedEntries) expect(e.fdcId === null, e.id).toBe(e.dataType === null);
  });

  it('has sane portions and at least a few drinkable foods', () => {
    for (const f of curatedFoods) {
      expect(f.portionG.lo, f.id).toBeGreaterThan(0);
      expect(f.portionG.hi, f.id).toBeGreaterThanOrEqual(f.portionG.lo);
    }
    expect(curatedFoods.filter((f) => f.drinkable).length).toBeGreaterThanOrEqual(3);
  });

  it('contains no supplement brand marker', () => {
    expect(JSON.stringify(curatedEntries).toLowerCase()).not.toContain('ghost');
  });
});

describe('suggestFromCurated', () => {
  it('suggests from the shipped list and honors exclusions', () => {
    const s = suggestFromCurated(interval(10, 20), [], 'NORMAL');
    expect(s).not.toBeNull();
    expect(s!.protein.lo).toBeGreaterThanOrEqual(20);
    const noDairyFish = suggestFromCurated(
      interval(10, 20),
      ['dairy', 'fish', 'meat', 'egg'],
      'NORMAL',
    );
    for (const f of noDairyFish!.foods) {
      expect(f.tags.some((t) => ['dairy', 'fish', 'meat', 'egg'].includes(t))).toBe(false);
    }
  });
  it('prefers drinkable foods under a SMALL hint', () => {
    const s = suggestFromCurated(interval(5, 8), [], 'SMALL')!;
    expect(s.foods.every((f) => f.drinkable)).toBe(true);
  });
  it('returns null for a zero gap', () => {
    expect(suggestFromCurated(interval(0, 0), [], 'NORMAL')).toBeNull();
  });
});
