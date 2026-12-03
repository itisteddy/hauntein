import { describe, expect, it } from 'vitest';
import {
  weekSummary,
  weekTrail,
  WEEK_BANISHED_MIN_DAYS,
  type TrailDay,
} from '../../src/domain/cycle';
import type { MealLog } from '../../src/domain/ghost';
import { interval } from '../../src/domain/interval';

const meal = (day: string, lo: number, hi = lo): MealLog => ({
  id: `${day}-${lo}`,
  day,
  protein: interval(lo, hi),
});

// 2026-10-14 is a Wednesday.
const TODAY = '2026-10-14';

describe('weekTrail', () => {
  it('uses the calendar week, Monday first, without a dose weekday', () => {
    const t = weekTrail([], TODAY, null, 100);
    expect(t.map((d) => d.date)).toEqual([
      '2026-10-12',
      '2026-10-13',
      '2026-10-14',
      '2026-10-15',
      '2026-10-16',
      '2026-10-17',
      '2026-10-18',
    ]);
    expect(t[2].isToday).toBe(true);
    expect(t.filter((d) => d.isToday)).toHaveLength(1);
  });

  it('starts on the latest dose weekday for a weekly cadence', () => {
    const t = weekTrail([], TODAY, 1, 100); // Monday dose
    expect(t[0].date).toBe('2026-10-12');
    expect(t[0].index).toBe(1);
    const sameDay = weekTrail([], TODAY, 3, 100); // Wednesday dose: today is day 1
    expect(sameDay[0].date).toBe(TODAY);
    expect(sameDay[0].isToday).toBe(true);
  });

  it('maps statuses from the LOW estimate and keeps unlogged days out of Haunting', () => {
    const logs = [
      meal('2026-10-12', 100, 140), // low reaches target
      meal('2026-10-13', 99, 140), // low misses by 1 g
      meal(TODAY, 20, 60),
    ];
    const t = weekTrail(logs, TODAY, null, 100);
    expect(t.map((d) => d.status)).toEqual([
      'BANISHED',
      'LINGERING',
      'HAUNTING',
      'AHEAD',
      'AHEAD',
      'AHEAD',
      'AHEAD',
    ]);
    const empty = weekTrail([], TODAY, null, 100);
    expect(empty.map((d) => d.status).slice(0, 3)).toEqual([
      'NOT_LOGGED',
      'NOT_LOGGED',
      'NOT_LOGGED',
    ]);
  });

  it('ignores meals logged on days after today', () => {
    const t = weekTrail([meal('2026-10-16', 500)], TODAY, null, 100);
    expect(t[4].status).toBe('AHEAD');
    expect(t[4].eaten).toEqual(interval(0, 0));
  });
});

describe('weekSummary', () => {
  const trailOf = (los: (number | null)[], target = 100): TrailDay[] =>
    weekTrail(
      los.flatMap((lo, i) => (lo === null ? [] : [meal(`2026-10-${12 + i}`, lo, lo + 20)])),
      '2026-10-18',
      null,
      target,
    );

  it('needs the named minimum of logged days', () => {
    expect(WEEK_BANISHED_MIN_DAYS).toBe(3);
    expect(weekSummary(trailOf([100, 100, null, null, null, null, null])).weekBanished).toBe(false);
    expect(weekSummary(trailOf([100, 100, 100, null, null, null, null])).weekBanished).toBe(true);
  });

  it('is blocked by one logged day that is not banished', () => {
    const s = weekSummary(trailOf([100, 100, 100, 99, null, null, null]));
    expect(s).toEqual({ loggedDays: 4, banishedDays: 3, weekBanished: false });
  });

  it('does not count unlogged days as misses', () => {
    const s = weekSummary(trailOf([120, null, 110, null, 100, null, null]));
    expect(s).toEqual({ loggedDays: 3, banishedDays: 3, weekBanished: true });
  });

  it('is never banished with zero logged days', () => {
    expect(weekSummary(weekTrail([], TODAY, null, 100))).toEqual({
      loggedDays: 0,
      banishedDays: 0,
      weekBanished: false,
    });
  });
});
