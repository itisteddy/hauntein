import { describe, expect, it } from 'vitest';
import {
  appetiteHint,
  cycleDay,
  cycleStats,
  weekdayOf,
  type Checkin,
  type CycleDayStat,
  type Hunger,
} from '../../src/domain/cycle';
import { interval } from '../../src/domain/interval';
import type { MealLog } from '../../src/domain/ghost';

// 2026-01-04 is a Sunday.
describe('weekdayOf / cycleDay', () => {
  it('knows calendar weekdays, including leap day', () => {
    expect(weekdayOf('2026-01-04')).toBe(0);
    expect(weekdayOf('2026-01-10')).toBe(6);
    expect(weekdayOf('2024-02-29')).toBe(4);
  });
  it('uses ((weekday − dose) mod 7) + 1 and wraps below the dose weekday', () => {
    // Dose on Wednesday (3): Sunday is 4 days after, Tuesday is 6 days after.
    expect(cycleDay('2026-01-07', 3)).toBe(1);
    expect(cycleDay('2026-01-04', 3)).toBe(5);
    expect(cycleDay('2026-01-06', 3)).toBe(7);
    expect(cycleDay('2026-01-04', 0)).toBe(1);
  });
  it('rejects malformed dates, impossible dates and bad weekdays', () => {
    expect(() => cycleDay('2026-1-4', 0)).toThrow(RangeError);
    expect(() => cycleDay('2026-02-30', 0)).toThrow(RangeError);
    expect(() => cycleDay('2026-01-04', 7 as never)).toThrow(RangeError);
  });
});

const log = (day: string, lo: number, hi = lo): MealLog => ({
  id: `${day}-${lo}`,
  day,
  protein: interval(lo, hi),
});
/** 2026-01-04 + n days. */
const d = (n: number) => new Date(Date.UTC(2026, 0, 4 + n)).toISOString().slice(0, 10);

describe('cycleStats', () => {
  it('always returns seven entries, empty without data', () => {
    const s = cycleStats([], [], 0, 100);
    expect(s.map((x) => x.cycleDay)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(s.every((x) => x.loggedDays === 0 && x.hitRate === null)).toBe(true);
  });

  it('withholds hit rate until 14 distinct logged days, then shows it', () => {
    // Dose weekday Sunday: d(n) has cycle day (n mod 7) + 1.
    const mk = (n: number) =>
      Array.from({ length: n }, (_, i) => log(d(i), i % 2 === 0 ? 100 : 10));
    expect(cycleStats(mk(13), [], 0, 100).every((x) => x.hitRate === null)).toBe(true);
    const s = cycleStats(mk(14), [], 0, 100);
    // Days 0..13: each cycle day appears twice, at offsets i and i+7 (different parities).
    expect(s.map((x) => x.hitRate)).toEqual([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]);
    expect(s[0]).toMatchObject({ loggedDays: 2, reachedDays: 1 });
  });

  it('counts a day as reached by the LOW bound and sums several meals per day', () => {
    const logs = [log(d(0), 40, 60), log(d(0), 40, 60)];
    const s = cycleStats(logs, [], 0, 100);
    expect(s[0]).toMatchObject({ loggedDays: 1, reachedDays: 0 }); // 80–120 g, lo < 100
    // days without logs never count against the rate
    expect(cycleStats([log(d(0), 100)], [], 0, 100)[0].reachedDays).toBe(1);
  });

  it('counts check-ins per cycle day, one per date (the last wins)', () => {
    const c = (n: number, hunger: Hunger): Checkin => ({ localDate: d(n), hunger });
    const s = cycleStats(
      [],
      [c(0, 'less'), c(0, 'more'), c(7, 'less'), c(14, 'usual'), c(1, 'more')],
      0,
      100,
    );
    expect(s[0]).toMatchObject({ lessHungry: 1, moreHungry: 1, usual: 1 });
    expect(s[1].moreHungry).toBe(1);
  });
});

const stat = (cycleDay: number, less: number, usual: number, more: number): CycleDayStat =>
  ({
    cycleDay,
    loggedDays: 0,
    reachedDays: 0,
    hitRate: null,
    lessHungry: less,
    usual,
    moreHungry: more,
  }) as CycleDayStat;

describe('appetiteHint thresholds', () => {
  it('is NORMAL with no check-ins', () => {
    expect(appetiteHint([stat(3, 0, 0, 0)], 3)).toBe('NORMAL');
    expect(appetiteHint([], 3)).toBe('NORMAL');
  });
  it('is SMALL when "less hungry" is at least half of check-ins, not below', () => {
    expect(appetiteHint([stat(2, 2, 2, 0)], 2)).toBe('SMALL'); // exactly half
    expect(appetiteHint([stat(2, 1, 2, 0)], 2)).toBe('NORMAL'); // a third
    expect(appetiteHint([stat(2, 3, 1, 0)], 2)).toBe('SMALL');
  });
  it('is LARGE when "more hungry" is at least half of check-ins, not below', () => {
    expect(appetiteHint([stat(5, 0, 1, 1)], 5)).toBe('LARGE');
    expect(appetiteHint([stat(5, 0, 3, 2)], 5)).toBe('NORMAL');
  });
  it('is NORMAL when less and more are each exactly half', () => {
    expect(appetiteHint([stat(4, 2, 0, 2)], 4)).toBe('NORMAL');
  });
  it('reads only the requested day and rejects days outside 1–7', () => {
    const stats = [stat(1, 5, 0, 0), stat(2, 0, 0, 5), stat(3, 0, 5, 0)];
    expect(appetiteHint(stats, 1)).toBe('SMALL');
    expect(appetiteHint(stats, 2)).toBe('LARGE');
    expect(appetiteHint(stats, 3)).toBe('NORMAL');
    expect(() => appetiteHint(stats, 0)).toThrow(RangeError);
    expect(() => appetiteHint(stats, 8)).toThrow(RangeError);
  });
  it('works end to end from check-ins', () => {
    const checkins: Checkin[] = [0, 7, 14].map((n) => ({
      localDate: d(n),
      hunger: 'less' as const,
    }));
    expect(appetiteHint(cycleStats([], checkins, 0, 100), 1)).toBe('SMALL');
  });
});
