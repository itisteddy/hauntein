import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  cycleDay,
  cycleStats,
  weekSummary,
  weekTrail,
  WEEK_BANISHED_MIN_DAYS,
  type Weekday,
} from '../../src/domain/cycle';
import { eatenForDay, ghostState, type MealLog } from '../../src/domain/ghost';
import { interval } from '../../src/domain/interval';

// Feature: ghost-week, week trail and week banished (requirements 16.1–16.5, 16.9).

const iso = (offset: number) =>
  new Date(Date.UTC(2000, 0, 1) + offset * 86_400_000).toISOString().slice(0, 10);
const dateOffset = fc.integer({ min: 30, max: 365 * 50 });
const weekday = fc.integer({ min: 0, max: 6 }) as fc.Arbitrary<Weekday>;
const cadence = fc.option(weekday, { nil: null });
const target = fc.integer({ min: 20, max: 250 });
const logsFor = (centre: number) =>
  fc
    .array(
      fc.record({
        back: fc.integer({ min: -3, max: 10 }),
        lo: fc.integer({ min: 0, max: 300 }),
        width: fc.integer({ min: 0, max: 80 }),
      }),
      { maxLength: 14 },
    )
    .map((rows): MealLog[] =>
      rows.map((r, i) => ({
        id: `m${i}`,
        day: iso(centre - r.back),
        protein: interval(r.lo, r.lo + r.width),
      })),
    );

describe('weekTrail properties', () => {
  it('always has seven consecutive days with exactly one today', () => {
    fc.assert(
      fc.property(dateOffset, cadence, target, (d, dose, t) => {
        const tr = weekTrail([], iso(d), dose, t);
        expect(tr).toHaveLength(7);
        tr.forEach((day, i) => expect(day.date).toBe(iso(d - tr.findIndex((x) => x.isToday) + i)));
        expect(tr.filter((x) => x.isToday)).toHaveLength(1);
      }),
    );
  });

  it('weekly cadence starts on cycle day 1 and indexes match cycleDay', () => {
    fc.assert(
      fc.property(dateOffset, weekday, target, (d, dose, t) => {
        const tr = weekTrail([], iso(d), dose, t);
        expect(cycleDay(tr[0].date, dose)).toBe(1);
        tr.forEach((day) => expect(cycleDay(day.date, dose)).toBe(day.index));
      }),
    );
  });

  it('future days are AHEAD, and a day is banished only when its low estimate reaches the target', () => {
    fc.assert(
      fc.property(
        dateOffset.chain((d) => fc.tuple(fc.constant(d), logsFor(d))),
        cadence,
        target,
        ([d, logs], dose, t) => {
          const today = iso(d);
          for (const day of weekTrail(logs, today, dose, t)) {
            if (day.date > today) expect(day.status).toBe('AHEAD');
            else if (!logs.some((l) => l.day === day.date)) expect(day.status).toBe('NOT_LOGGED');
            else {
              const eaten = eatenForDay(logs, day.date);
              expect(day.status).toBe(ghostState(t, eaten));
              expect(day.status === 'BANISHED').toBe(eaten.lo >= t);
            }
          }
        },
      ),
    );
  });
});

describe('weekSummary properties', () => {
  it('week banished iff enough logged days and all of them clear the target at the low end', () => {
    fc.assert(
      fc.property(
        dateOffset.chain((d) => fc.tuple(fc.constant(d), logsFor(d))),
        cadence,
        target,
        ([d, logs], dose, t) => {
          const tr = weekTrail(logs, iso(d), dose, t);
          const s = weekSummary(tr);
          const logged = tr.filter((x) => x.date <= iso(d) && logs.some((l) => l.day === x.date));
          expect(s.loggedDays).toBe(logged.length);
          expect(s.weekBanished).toBe(
            logged.length >= WEEK_BANISHED_MIN_DAYS &&
              logged.every((x) => eatenForDay(logs, x.date).lo >= t),
          );
          if (s.loggedDays === 0) expect(s.weekBanished).toBe(false);
          expect(s.banishedDays).toBeLessThanOrEqual(s.loggedDays);
        },
      ),
    );
  });

  it('agrees with the cycle hit-rate definition of a reached day', () => {
    fc.assert(
      fc.property(
        dateOffset.chain((d) => fc.tuple(fc.constant(d), logsFor(d))),
        weekday,
        target,
        ([d, logs], dose, t) => {
          const tr = weekTrail(logs, iso(d), dose, t);
          const stats = cycleStats(logs, [], dose, t);
          // Within one week each cycle day occurs once, so its status banished <=> reached for that date.
          for (const day of tr) {
            if (day.status === 'AHEAD' || day.status === 'NOT_LOGGED') continue;
            const reached = eatenForDay(logs, day.date).lo >= t;
            expect(day.status === 'BANISHED').toBe(reached);
            expect(stats[day.index - 1].loggedDays).toBeGreaterThan(0);
          }
        },
      ),
    );
  });
});
