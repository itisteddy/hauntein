import type { ErrorCode } from '../services/contracts';

const HOUR = 3600;
const DAY = 24 * HOUR;

/**
 * Short, plain wait hint shown under an error message. Returns null when there is nothing useful to say.
 * Photo budget resets (DAILY_LIMIT) are described in days, hours or "next month", never as a minute count.
 */
export function retryHint(
  code: ErrorCode | undefined,
  retryAfter: number | undefined,
): string | null {
  if (retryAfter === undefined || !Number.isFinite(retryAfter) || retryAfter <= 0) return null;
  if (code === 'DAILY_LIMIT') {
    if (retryAfter > 2 * DAY) return 'Boo is back with fresh energy next month.';
    if (retryAfter > DAY) return 'Boo is back with fresh energy in about 2 days.';
    if (retryAfter >= 2 * HOUR)
      return `Boo is back with fresh energy in about ${Math.round(retryAfter / HOUR)} hours (UTC midnight).`;
    if (retryAfter > HOUR) return 'Boo is back with fresh energy in about 1 hour.';
    return 'Boo is back with fresh energy within the hour.';
  }
  return `Try again in about ${Math.max(1, Math.ceil(retryAfter / 60))} min.`;
}
