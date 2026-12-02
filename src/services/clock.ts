import type { LocalDate } from '../domain/ghost';

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date of `now` as YYYY-MM-DD. */
export function localDateOf(now: Date = new Date()): LocalDate {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Add whole days to a YYYY-MM-DD date (UTC arithmetic, so daylight saving cannot shift it). */
export function addDays(date: LocalDate, days: number): LocalDate {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}
