import { describe, expect, it } from 'vitest';
import { eatenForDay, gap, ghostState, type MealLog } from '../../src/domain/ghost';
import { interval } from '../../src/domain/interval';

const log = (id: string, day: string, lo: number, hi: number): MealLog => ({
  id,
  day,
  protein: interval(lo, hi),
});

describe('eatenForDay', () => {
  it('is [0, 0] for an empty day', () => {
    expect(eatenForDay([], '2026-01-05')).toEqual({ lo: 0, hi: 0 });
    expect(eatenForDay([log('a', '2026-01-04', 10, 20)], '2026-01-05')).toEqual({ lo: 0, hi: 0 });
  });
  it('sums only the requested day', () => {
    const logs = [
      log('a', '2026-01-05', 10, 20),
      log('b', '2026-01-05', 5, 6),
      log('c', '2026-01-06', 50, 60),
    ];
    expect(eatenForDay(logs, '2026-01-05')).toEqual({ lo: 15, hi: 26 });
  });
});

describe('gap and ghostState', () => {
  it('computes the gap interval', () => {
    expect(gap(100, interval(30, 50))).toEqual({ lo: 50, hi: 70 });
    expect(gap(100, interval(120, 130))).toEqual({ lo: 0, hi: 0 });
    expect(gap(100, interval(90, 130))).toEqual({ lo: 0, hi: 10 });
  });
  it('classifies the day', () => {
    expect(ghostState(100, interval(100, 120))).toBe('BANISHED');
    expect(ghostState(100, interval(40, 99.9))).toBe('HAUNTING');
    expect(ghostState(100, interval(80, 100))).toBe('LINGERING');
    expect(ghostState(100, interval(0, 0))).toBe('HAUNTING');
  });
  it('an exact hit at the target is banished', () => {
    expect(ghostState(100, interval(100, 100))).toBe('BANISHED');
  });
});
