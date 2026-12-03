import { describe, expect, it } from 'vitest';
import {
  add,
  contains,
  display,
  displayHigh,
  displayLow,
  fogLevel,
  interval,
  scale,
  sum,
  width,
} from '../../src/domain/interval';

describe('interval()', () => {
  it('builds a valid interval', () => expect(interval(1, 2)).toEqual({ lo: 1, hi: 2 }));
  it.each([
    [NaN, 1],
    [1, NaN],
    [-1, 2],
    [1, -2],
    [3, 2],
    [0, Infinity],
    [-Infinity, 1],
  ])('throws RangeError for (%s, %s)', (lo, hi) => {
    expect(() => interval(lo, hi)).toThrow(RangeError);
  });
});

describe('sum / add / scale', () => {
  it('sum of nothing is [0, 0]', () => expect(sum([])).toEqual({ lo: 0, hi: 0 }));
  it('adds bound-wise', () => {
    expect(add(interval(1, 2), interval(3, 5))).toEqual({ lo: 4, hi: 7 });
    expect(sum([interval(1, 2), interval(3, 5), interval(0, 1)])).toEqual({ lo: 4, hi: 8 });
  });
  it('scales a portion by protein per 100 g', () => {
    expect(scale(interval(100, 200), 25)).toEqual({ lo: 25, hi: 50 });
    expect(scale(interval(0, 0), 25)).toEqual({ lo: 0, hi: 0 });
  });
  it('rejects invalid protein density', () => {
    expect(() => scale(interval(1, 2), -1)).toThrow(RangeError);
    expect(() => scale(interval(1, 2), NaN)).toThrow(RangeError);
  });
});

describe('contains / width / fogLevel', () => {
  it('contains is inclusive', () => {
    expect(contains(interval(0, 10), interval(0, 10))).toBe(true);
    expect(contains(interval(0, 10), interval(2, 11))).toBe(false);
  });
  it('width', () => expect(width(interval(2, 7))).toBe(5));
  it('fog is 0 for exact values and 1 for [0, hi≥1]', () => {
    expect(fogLevel(interval(20, 20))).toBe(0);
    expect(fogLevel(interval(0, 10))).toBe(1);
    expect(fogLevel(interval(5, 10))).toBe(0.5);
  });
  it('fog uses max(hi, 1) as the denominator', () => {
    expect(fogLevel(interval(0, 0))).toBe(0);
    expect(fogLevel(interval(0, 0.5))).toBe(0.5);
  });
});

describe('display', () => {
  it('shows a single number when rounded bounds match', () => {
    expect(display(interval(20, 20))).toBe('20 g');
    expect(display(interval(19.6, 20.4))).toBe('19–21 g');
    expect(display(interval(20, 20.5))).toBe('20–21 g');
  });
  it('shows a range otherwise', () => {
    expect(display(interval(18, 27))).toBe('18–27 g');
    expect(display(interval(17.6, 26.5))).toBe('17–27 g');
  });
  it('handles zero', () => {
    expect(display(interval(0, 0))).toBe('0 g');
    expect(display(interval(0, 0.4))).toBe('0–1 g');
    expect(display(interval(0, 0.6))).toBe('0–1 g');
  });
  it('handles large values', () => {
    expect(display(interval(1234.4, 98765.6))).toBe('1234–98766 g');
  });
  it('is a single number only when the exact range is within one gram', () => {
    expect(display(interval(20.2, 20.9))).toBe('20–21 g');
    expect(display(interval(20.0, 21.0))).toBe('20–21 g');
    expect(display(interval(20.3, 20.3))).toBe('20–21 g');
  });
  it('ignores float noise on a high end but never lifts a low end', () => {
    const noisy = (0.1 + 0.2) * 100; // 30.000000000000004
    expect(noisy).not.toBe(30);
    expect(displayHigh(noisy)).toBe(30);
    expect(displayLow(noisy)).toBe(30);
    expect(displayLow(29.999999999999996)).toBe(29);
    expect(displayHigh(29.999999999999996)).toBe(30);
    expect(display(interval(29.5, noisy))).toBe('29–30 g');
  });
});
