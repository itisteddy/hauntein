import { describe, expect, it } from 'vitest';
import { interval } from '../../src/domain/interval';
import { suggest, type CuratedFood } from '../../src/domain/suggest';

const food = (id: string, over: Partial<CuratedFood> = {}): CuratedFood => ({
  id,
  fdcId: 1,
  name: id,
  proteinPer100g: 20,
  kcalPer100g: 100,
  portionG: interval(100, 100),
  volumeMl: 100,
  drinkable: false,
  tags: [],
  ...over,
});

describe('suggest', () => {
  it('returns null when gap.hi is 0', () => {
    expect(suggest(interval(0, 0), [food('a')], [], 'NORMAL')).toBeNull();
  });
  it('returns null for an empty or fully excluded list', () => {
    expect(suggest(interval(5, 10), [], [], 'NORMAL')).toBeNull();
    expect(
      suggest(interval(5, 10), [food('a', { tags: ['dairy'] })], ['dairy'], 'NORMAL'),
    ).toBeNull();
  });
  it('covers gap.hi using the LOW protein estimate', () => {
    // a: low 10 g, high 30 g. gap.hi = 15 is not covered by a alone.
    const a = food('a', { portionG: interval(50, 150), proteinPer100g: 20, volumeMl: 10 });
    const b = food('b', { portionG: interval(100, 100), proteinPer100g: 20, volumeMl: 500 });
    const s = suggest(interval(5, 15), [a, b], [], 'NORMAL')!;
    expect(s.partial).toBe(false);
    expect(s.foods.map((f) => f.id)).toEqual(['b']);
  });
  it('picks the lowest volume among covering combinations', () => {
    const big = food('big', { volumeMl: 400 });
    const small = food('small', { volumeMl: 50 });
    expect(suggest(interval(10, 20), [big, small], [], 'NORMAL')!.foods.map((f) => f.id)).toEqual([
      'small',
    ]);
  });
  it('breaks volume ties by protein per 100 kcal, then id', () => {
    const lean = food('z', { kcalPer100g: 80 });
    const rich = food('a', { kcalPer100g: 200 });
    expect(suggest(interval(10, 20), [rich, lean], [], 'NORMAL')!.foods[0].id).toBe('z');
    const t1 = food('b');
    const t2 = food('a');
    expect(suggest(interval(10, 20), [t1, t2], [], 'NORMAL')!.foods[0].id).toBe('a');
  });
  it('combines up to three foods and never repeats one', () => {
    const f = ['a', 'b', 'c', 'd'].map((id) => food(id, { portionG: interval(50, 50) })); // 10 g each
    const s = suggest(interval(20, 30), f, [], 'NORMAL')!;
    expect(s.partial).toBe(false);
    expect(s.foods).toHaveLength(3);
    expect(new Set(s.foods.map((x) => x.id)).size).toBe(3);
  });
  it('returns the best partial combination when nothing covers the gap', () => {
    const f = ['a', 'b', 'c', 'd'].map((id, i) => food(id, { proteinPer100g: 10 * (i + 1) }));
    const s = suggest(interval(90, 100), f, [], 'NORMAL')!;
    expect(s.partial).toBe(true);
    expect(s.foods.map((x) => x.id)).toEqual(['b', 'c', 'd']);
    expect(s.protein.lo).toBe(90);
  });
  it('honors exclusion tags', () => {
    const dairy = food('milk', { tags: ['dairy'], volumeMl: 1 });
    const other = food('tofu', { tags: ['soy'] });
    expect(
      suggest(interval(10, 20), [dairy, other], ['dairy'], 'NORMAL')!.foods.map((f) => f.id),
    ).toEqual(['tofu']);
  });
  it('SMALL hint prefers drinkable foods; LARGE and NORMAL do not', () => {
    const solid = food('solid', { volumeMl: 60, drinkable: false });
    const drink = food('drink', { volumeMl: 200, drinkable: true });
    const list = [solid, drink];
    expect(suggest(interval(10, 20), list, [], 'SMALL')!.foods[0].id).toBe('drink');
    expect(suggest(interval(10, 20), list, [], 'NORMAL')!.foods[0].id).toBe('solid');
    expect(suggest(interval(10, 20), list, [], 'LARGE')!.foods[0].id).toBe('solid');
  });
  it('is independent of input order', () => {
    const f = ['a', 'b', 'c'].map((id) => food(id));
    expect(suggest(interval(10, 20), f, [], 'NORMAL')).toEqual(
      suggest(interval(10, 20), [...f].reverse(), [], 'NORMAL'),
    );
  });
});
