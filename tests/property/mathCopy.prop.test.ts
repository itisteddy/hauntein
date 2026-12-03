import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { display, interval, scale, sum, type Interval } from '../../src/domain/interval';
import { mathRows, type MathItem } from '../../src/domain/mathCopy';

const portion = fc
  .tuple(
    fc.double({ min: 0, max: 3000, noNaN: true }),
    fc.double({ min: 0, max: 3000, noNaN: true }),
  )
  .map(([a, b]): Interval => interval(Math.min(a, b), Math.max(a, b)));
const per100g = fc.double({ min: 0, max: 100, noNaN: true });
const name = fc.stringMatching(/^[A-Za-z][A-Za-z ]{0,20}$/);
const matched = fc.record({ name, portion, per100g });
const manual = fc.record({ name, portion });
const meal = fc.array(fc.oneof(matched, manual), { maxLength: 8 }) as fc.Arbitrary<MathItem[]>;

describe('mathRows properties', () => {
  // Validates: R-J 19.2, 19.4
  it('R-J: row protein and the total equal scale and sum, and the text shows their display', () => {
    fc.assert(
      fc.property(meal, (items) => {
        const m = mathRows(items);
        const expected = items.filter((i) => i.per100g !== undefined);
        const eaten = sum(expected.map((i) => scale(i.portion, i.per100g!)));
        expect(m.total.lo).toBeCloseTo(eaten.lo, 6);
        expect(m.total.hi).toBeCloseTo(eaten.hi, 6);
        expect(m.total.text).toBe(`Meal total: ${display(m.total)}`);
        expect(m.lowLine).toBe(
          `The low end, ${Math.round(m.total.lo)} g, is what counts toward your target.`,
        );
        m.rows.forEach((r, n) => {
          if (r.kind === 'matched') {
            const p = scale(items[n].portion, items[n].per100g!);
            expect(r.protein).toEqual(p);
            expect(r.text).toContain(`= ${display(p)}`);
            expect(r.text).toContain(`${display(items[n].portion)} ×`);
          }
        });
      }),
      { numRuns: 300 },
    );
  });

  // Validates: R-J 19.3
  it('R-J: manual rows never change the total and are never multiplied', () => {
    fc.assert(
      fc.property(meal, fc.array(manual, { maxLength: 4 }), (items, extra) => {
        const base = mathRows(items);
        const more = mathRows([...items, ...extra]);
        expect(more.total.lo).toBe(base.total.lo);
        expect(more.total.hi).toBe(base.total.hi);
        for (const r of mathRows(extra).rows) {
          expect(r.kind).toBe('manual');
          expect(r.protein).toBeUndefined();
          expect(r.text).toContain('no USDA match, entered by hand');
          expect(r.text).not.toContain('×');
        }
      }),
      { numRuns: 300 },
    );
  });

  // Validates: R-J 19.5
  it('R-J: the copy states arithmetic only, with no percentage or accuracy word', () => {
    fc.assert(
      fc.property(meal, (items) => {
        const m = mathRows(items);
        const all = [...m.rows.map((r) => r.text), m.total.text, m.lowLine].join('\n');
        expect(all).not.toMatch(/%|accura/i);
        expect(m.total.text).toMatch(/\d/);
      }),
      { numRuns: 300 },
    );
  });
});
