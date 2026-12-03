import { eatenForDay, ghostState, type LocalDate, type MealLog } from './ghost';
import { interval, type Interval } from './interval';
import type { AppetiteHint } from './suggest';

/** 0 = Sunday ... 6 = Saturday. Only the weekday of a weekly injection is stored, never a dose. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type CycleDayNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Hunger = 'less' | 'usual' | 'more';

export interface Checkin {
  localDate: LocalDate;
  hunger: Hunger;
}

export interface CycleDayStat {
  cycleDay: CycleDayNumber;
  /** Distinct days with at least one meal log that fall on this cycle day. */
  loggedDays: number;
  /** Of those, days where the target was BANISHED (eaten.lo ≥ target). */
  reachedDays: number;
  /** reachedDays / loggedDays, or null until at least MIN_LOG_DAYS days of logs exist. */
  hitRate: number | null;
  /** The user's own check-ins on this cycle day (one per date, the last one wins). */
  lessHungry: number;
  usual: number;
  moreHungry: number;
}

/** Hit rates need at least this many distinct logged days overall (requirement 8.4). */
export const MIN_LOG_DAYS = 14;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseDate(date: LocalDate): number {
  const m = DATE_RE.exec(date);
  if (!m) throw new RangeError(`Expected a YYYY-MM-DD date (got ${date})`);
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(ms);
  if (
    d.getUTCFullYear() !== Number(m[1]) ||
    d.getUTCMonth() !== Number(m[2]) - 1 ||
    d.getUTCDate() !== Number(m[3])
  ) {
    throw new RangeError(`Not a real calendar date (got ${date})`);
  }
  return ms;
}

/** Weekday of a local calendar date. Pure: uses UTC arithmetic on the date string only. */
export function weekdayOf(date: LocalDate): Weekday {
  return new Date(parseDate(date)).getUTCDay() as Weekday;
}

/** Cycle day 1..7 where day 1 is the dose weekday: ((weekday − dose) mod 7) + 1. */
export function cycleDay(date: LocalDate, doseWeekday: Weekday): CycleDayNumber {
  if (!Number.isInteger(doseWeekday) || doseWeekday < 0 || doseWeekday > 6) {
    throw new RangeError(`doseWeekday must be an integer 0–6 (got ${doseWeekday})`);
  }
  return (((((weekdayOf(date) - doseWeekday) % 7) + 7) % 7) + 1) as CycleDayNumber;
}

/**
 * Per cycle day (always 7 entries, days 1..7): hit rate from the user's own logs and the
 * user's own hunger check-ins. `target` is the chosen daily grams.
 */
export function cycleStats(
  logs: readonly MealLog[],
  checkins: readonly Checkin[],
  doseWeekday: Weekday,
  target: number,
): CycleDayStat[] {
  const stats: CycleDayStat[] = Array.from({ length: 7 }, (_, i) => ({
    cycleDay: (i + 1) as CycleDayNumber,
    loggedDays: 0,
    reachedDays: 0,
    hitRate: null,
    lessHungry: 0,
    usual: 0,
    moreHungry: 0,
  }));

  const days = [...new Set(logs.map((l) => l.day))];
  for (const day of days) {
    const s = stats[cycleDay(day, doseWeekday) - 1];
    s.loggedDays += 1;
    if (eatenForDay(logs, day).lo >= target) s.reachedDays += 1;
  }
  if (days.length >= MIN_LOG_DAYS) {
    for (const s of stats) s.hitRate = s.loggedDays > 0 ? s.reachedDays / s.loggedDays : null;
  }

  const lastPerDate = new Map<LocalDate, Hunger>();
  for (const c of checkins) {
    cycleDay(c.localDate, doseWeekday); // validates the date
    lastPerDate.set(c.localDate, c.hunger);
  }
  for (const [date, hunger] of lastPerDate) {
    const s = stats[cycleDay(date, doseWeekday) - 1];
    if (hunger === 'less') s.lessHungry += 1;
    else if (hunger === 'more') s.moreHungry += 1;
    else s.usual += 1;
  }
  return stats;
}

/**
 * SMALL when the user's own check-ins mark this cycle day "less hungry" on at least half of
 * the check-ins for that day, LARGE for "more hungry" likewise, otherwise NORMAL. If both are
 * exactly half the answer is NORMAL. With no check-ins the answer is NORMAL.
 */
export function appetiteHint(stats: readonly CycleDayStat[], day: number): AppetiteHint {
  if (!Number.isInteger(day) || day < 1 || day > 7) {
    throw new RangeError(`day must be an integer 1–7 (got ${day})`);
  }
  const s = stats.find((x) => x.cycleDay === day);
  if (!s) return 'NORMAL';
  const total = s.lessHungry + s.usual + s.moreHungry;
  if (total === 0) return 'NORMAL';
  const less = s.lessHungry * 2 >= total;
  const more = s.moreHungry * 2 >= total;
  if (less === more) return 'NORMAL';
  return less ? 'SMALL' : 'LARGE';
}

/** A week counts as banished only with at least this many logged days (one good day is not a week). */
export const WEEK_BANISHED_MIN_DAYS = 3;

export type TrailDayStatus = 'BANISHED' | 'LINGERING' | 'HAUNTING' | 'NOT_LOGGED' | 'AHEAD';

export interface TrailDay {
  date: LocalDate;
  /** Position in the week, 1..7. For a weekly injection this is the cycle day. */
  index: CycleDayNumber;
  weekday: Weekday;
  isToday: boolean;
  status: TrailDayStatus;
  /** The day's protein range from logged meals; 0–0 when nothing is logged or the day is ahead. */
  eaten: Interval;
}

function shiftDate(date: LocalDate, days: number): LocalDate {
  const d = new Date(parseDate(date) + days * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/**
 * The seven days of the current week. With a dose weekday the week is the current cycle
 * (day 1 = the latest dose weekday on or before `today`). Without one it is the calendar week,
 * Monday first, as the ring draws it. Each logged day's status comes from `ghostState`, so a day
 * is BANISHED only when its LOW estimate reaches the target. Days with no meals are NOT_LOGGED
 * (never HAUNTING); days after `today` are AHEAD.
 */
export function weekTrail(
  logs: readonly MealLog[],
  today: LocalDate,
  doseWeekday: Weekday | null,
  target: number,
): TrailDay[] {
  const back = doseWeekday === null ? (weekdayOf(today) + 6) % 7 : cycleDay(today, doseWeekday) - 1;
  const start = shiftDate(today, -back);
  const zero = interval(0, 0);
  return Array.from({ length: 7 }, (_, i) => {
    const date = shiftDate(start, i);
    const hasLog = logs.some((l) => l.day === date);
    const ahead = date > today;
    const eaten = !ahead && hasLog ? eatenForDay(logs, date) : zero;
    const status: TrailDayStatus = ahead
      ? 'AHEAD'
      : hasLog
        ? ghostState(target, eaten)
        : 'NOT_LOGGED';
    return {
      date,
      index: (i + 1) as CycleDayNumber,
      weekday: weekdayOf(date),
      isToday: date === today,
      status,
      eaten,
    };
  });
}

export interface WeekSummary {
  loggedDays: number;
  banishedDays: number;
  weekBanished: boolean;
}

/** Unlogged and future days are ignored; they are not misses. */
export function weekSummary(trail: readonly TrailDay[]): WeekSummary {
  const logged = trail.filter(
    (d) => d.status === 'BANISHED' || d.status === 'LINGERING' || d.status === 'HAUNTING',
  );
  const banishedDays = logged.filter((d) => d.status === 'BANISHED').length;
  return {
    loggedDays: logged.length,
    banishedDays,
    weekBanished: logged.length >= WEEK_BANISHED_MIN_DAYS && banishedDays === logged.length,
  };
}
