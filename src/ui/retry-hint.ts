import type { ErrorCode } from '../services/contracts';

const HOUR = 3600;
const DAY = 24 * HOUR;

/**
 * Short, plain timing note shown after an error message. The message already says whether trying
 * again helps; this only adds when. Returns null when there is nothing useful to add.
 * Photo budget resets (DAILY_LIMIT) are described in days, hours or "next month", never as a minute count.
 */
export function retryHint(
  code: ErrorCode | undefined,
  retryAfter: number | undefined,
): string | null {
  if (retryAfter === undefined || !Number.isFinite(retryAfter) || retryAfter <= 0) return null;
  if (code === 'DAILY_LIMIT') {
    if (retryAfter > 2 * DAY) return 'It resets next month.';
    if (retryAfter > DAY) return 'It resets in about 2 days.';
    if (retryAfter >= 2 * HOUR)
      return `It resets in about ${Math.round(retryAfter / HOUR)} hours (UTC midnight).`;
    if (retryAfter > HOUR) return 'It resets in about 1 hour.';
    return 'It resets within the hour.';
  }
  return `Suggested wait: about ${Math.max(1, Math.ceil(retryAfter / 60))} min.`;
}
