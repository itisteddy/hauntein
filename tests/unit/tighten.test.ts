import { describe, expect, it } from 'vitest';
import { interval } from '../../src/domain/interval';
import { tighten } from '../../src/domain/tighten';

describe('tighten', () => {
  const o = interval(30, 60);
  it('picks thirds', () => {
    expect(tighten(o, { kind: 'size', size: 'S' })).toEqual({ lo: 30, hi: 40 });
    expect(tighten(o, { kind: 'size', size: 'M' })).toEqual({ lo: 40, hi: 50 });
    expect(tighten(o, { kind: 'size', size: 'L' })).toEqual({ lo: 50, hi: 60 });
  });
  it('weighed is exact and may fall outside the original', () => {
    expect(tighten(o, { kind: 'weighed', grams: 100 })).toEqual({ lo: 100, hi: 100 });
    expect(tighten(o, { kind: 'weighed', grams: 5 })).toEqual({ lo: 5, hi: 5 });
  });
  it('rejects an invalid weighed amount', () => {
    expect(() => tighten(o, { kind: 'weighed', grams: -1 })).toThrow(RangeError);
    expect(() => tighten(o, { kind: 'weighed', grams: NaN })).toThrow(RangeError);
  });
  it('an exact interval stays exact', () => {
    expect(tighten(interval(7, 7), { kind: 'size', size: 'M' })).toEqual({ lo: 7, hi: 7 });
  });
});
