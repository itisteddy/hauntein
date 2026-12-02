import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { sanitizeCandidates } from '../../src/services/contracts';

// Feature: meal-vision-pipeline, Property 12: Vision output never carries nutrients.
// Validates: Requirements 3.2, 3.3

const EXTRA_KEYS = ['protein', 'calories', 'kcal', 'macros', 'nutrients', 'fat', 'carbs', 'x'];

const label = fc
  .string({ minLength: 1, maxLength: 80 })
  .filter((s) => s.trim().length > 0 && s.trim().length <= 80);
const portion = fc
  .tuple(
    fc.double({ min: 0, max: 3000, noNaN: true }),
    fc.double({ min: 0, max: 3000, noNaN: true }),
  )
  .map(([a, b]) => ({ lo: Math.min(a, b), hi: Math.max(a, b) }));
const extras = fc.dictionary(fc.constantFrom(...EXTRA_KEYS), fc.anything(), { maxKeys: 5 });

const item = fc
  .tuple(label, portion, fc.double({ min: 0, max: 1, noNaN: true }), extras, extras)
  .map(([l, p, c, itemExtra, portionExtra]) => ({
    expected: { label: l.trim(), portionG: p, confidence: c },
    raw: { ...itemExtra, label: l, portionG: { ...portionExtra, ...p }, confidence: c },
  }));

function assertClean(out: ReturnType<typeof sanitizeCandidates>) {
  if (out === null) return;
  for (const it of out) {
    expect(Object.keys(it).sort()).toEqual(['confidence', 'label', 'portionG']);
    expect(Object.keys(it.portionG).sort()).toEqual(['hi', 'lo']);
  }
}

describe('Property 12: sanitizer output carries no nutrients', () => {
  it('drops extra keys from valid objects and keeps the three fields', () => {
    fc.assert(
      fc.property(fc.array(item, { maxLength: 12 }), extras, (items, topExtra) => {
        const out = sanitizeCandidates({ ...topExtra, items: items.map((i) => i.raw) });
        expect(out).not.toBeNull();
        assertClean(out);
        expect(out).toEqual(items.map((i) => i.expected));
      }),
      { numRuns: 500 },
    );
  });

  it('either rejects or returns only the three fields for arbitrary JSON', () => {
    fc.assert(
      fc.property(fc.anything(), (raw) => assertClean(sanitizeCandidates(raw))),
      { numRuns: 500 },
    );
    fc.assert(
      fc.property(fc.array(fc.anything(), { maxLength: 6 }), (items) =>
        assertClean(sanitizeCandidates({ items })),
      ),
      { numRuns: 500 },
    );
  });

  it('rejects objects whose items break the invariants', () => {
    const bad = [
      { label: 'x', portionG: { lo: 5, hi: 1 }, confidence: 0.5 },
      { label: 'x', portionG: { lo: -1, hi: 1 }, confidence: 0.5 },
      { label: 'x', portionG: { lo: 1, hi: 2 }, confidence: 1.5 },
      { label: '   ', portionG: { lo: 1, hi: 2 }, confidence: 0.5 },
      { label: 'x', portionG: { lo: 1, hi: null }, confidence: 0.5 },
      { label: 'x', portionG: { lo: 1, hi: 2 }, confidence: '0.5' },
    ];
    for (const b of bad) expect(sanitizeCandidates({ items: [b] })).toBeNull();
  });
});
