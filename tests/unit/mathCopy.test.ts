import { describe, expect, it } from 'vitest';
import { SAMPLE_MEALS } from '../../src/demo/samples';
import { curatedSearch } from '../../src/services/match';
import { display, displayLow, interval, scale, sum } from '../../src/domain/interval';
import { mathRows } from '../../src/domain/mathCopy';
import { mealProtein, type FoodItem } from '../../src/domain/model';

describe('mathRows examples (R-J)', () => {
  it('prints one matched item as portion × per 100 g = protein, then the total and the low-end line', () => {
    const m = mathRows([{ name: 'Cooked lentils', portion: interval(100, 180), per100g: 9.02 }]);
    expect(m.rows).toHaveLength(1);
    expect(m.rows[0].text).toBe('Cooked lentils: 100–180 g × 9.02 g per 100 g = 9–17 g');
    expect(m.total.text).toBe('Meal total: 9–17 g');
    expect(m.lowLine).toBe('The low end, 9 g, is what counts toward your target.');
  });

  it('shows one number only when floor(lo) = ceil(hi)', () => {
    const m = mathRows([{ name: 'Egg', portion: interval(50, 50), per100g: 12.5 }]);
    expect(mathRows([{ name: 'Whey', portion: interval(50, 50), per100g: 40 }]).total.text).toBe(
      'Meal total: 20 g',
    );
    expect(m.rows[0].text).toBe('Egg: 50 g × 12.5 g per 100 g = 6–7 g');
    expect(m.total.text).toBe('Meal total: 6–7 g');
  });

  it('shows a manual-only meal without multiplying, with a zero total', () => {
    const m = mathRows([{ name: 'Mystery stew', portion: interval(200, 300) }]);
    expect(m.rows[0].kind).toBe('manual');
    expect(m.rows[0].text).toBe('Mystery stew: 200–300 g, no USDA match, entered by hand');
    expect(m.total).toMatchObject({ lo: 0, hi: 0, text: 'Meal total: 0 g' });
    expect(m.lowLine).toBe('The low end, 0 g, is what counts toward your target.');
  });

  it('adds only matched rows in a mixed meal', () => {
    const m = mathRows([
      { name: 'Mystery stew', portion: interval(200, 300) },
      { name: 'Cottage cheese', portion: interval(80, 160), per100g: 11 },
    ]);
    expect(m.rows.map((r) => r.kind)).toEqual(['manual', 'matched']);
    expect(m.total.lo).toBeCloseTo(8.8);
    expect(m.total.hi).toBeCloseTo(17.6);
    expect(m.total.text).toBe('Meal total: 8–18 g');
  });

  it('has an empty meal total of 0 g', () => {
    expect(mathRows([]).total.text).toBe('Meal total: 0 g');
  });
});

describe('mathRows over every Demo Mode sample (R-J 19.4)', () => {
  for (const sample of SAMPLE_MEALS) {
    it(`${sample.name}: displayed numbers equal the ghost's values`, () => {
      const items = sample.items.map((c) => {
        const match = curatedSearch(c.label)[0];
        expect(match, `no match for ${c.label}`).toBeDefined();
        return { name: c.label, portion: c.portionG, per100g: match.proteinPer100g };
      });
      const m = mathRows(items);
      const foodItems: FoodItem[] = items.map((i, n) => ({
        id: String(n),
        label: i.name,
        fdcId: null,
        fdcDescription: i.name,
        proteinPer100g: i.per100g,
        portionG: i.portion,
        source: 'vision',
      }));
      const eaten = mealProtein({ items: foodItems });
      expect(m.total.lo).toBe(eaten.lo);
      expect(m.total.hi).toBe(eaten.hi);
      expect(m.total.text).toBe(`Meal total: ${display(eaten)}`);
      expect(m.lowLine).toContain(`The low end, ${displayLow(eaten.lo)} g,`);
      m.rows.forEach((r, n) => {
        const p = scale(items[n].portion, items[n].per100g);
        expect(r.protein).toEqual(p);
        expect(r.text).toBe(
          `${items[n].name}: ${display(items[n].portion)} × ${items[n].per100g} g per 100 g = ${display(p)}`,
        );
      });
      expect(m.total).toMatchObject(sum(m.rows.map((r) => r.protein!)));
    });
  }
});
