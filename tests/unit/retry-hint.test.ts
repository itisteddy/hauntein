import { describe, expect, it } from 'vitest';
import { retryHint } from '../../src/ui/retry-hint';

describe('retryHint', () => {
  it('gives nothing without a usable retryAfter', () => {
    expect(retryHint('DAILY_LIMIT', undefined)).toBeNull();
    expect(retryHint('DAILY_LIMIT', 0)).toBeNull();
    expect(retryHint('RATE_LIMITED', Number.NaN)).toBeNull();
  });
  it('keeps minutes for short rate limits', () => {
    expect(retryHint('RATE_LIMITED', 120)).toBe('Try again in about 2 min.');
    expect(retryHint('RATE_LIMITED', 5)).toBe('Try again in about 1 min.');
    expect(retryHint(undefined, 90)).toBe('Try again in about 2 min.');
  });
  it('uses hours, days and next month for the photo budget', () => {
    expect(retryHint('DAILY_LIMIT', 1800)).toBe('Boo is back with fresh energy within the hour.');
    expect(retryHint('DAILY_LIMIT', 3601)).toBe('Boo is back with fresh energy in about 1 hour.');
    expect(retryHint('DAILY_LIMIT', 5 * 3600)).toBe(
      'Boo is back with fresh energy in about 5 hours (UTC midnight).',
    );
    expect(retryHint('DAILY_LIMIT', 86400)).toContain('24 hours');
    expect(retryHint('DAILY_LIMIT', 86401)).toContain('2 days');
    expect(retryHint('DAILY_LIMIT', 3 * 86400)).toBe('Boo is back with fresh energy next month.');
  });
  it('never prints a large minute count for DAILY_LIMIT', () => {
    for (const s of [60, 3600, 40000, 86400, 200000, 2_000_000])
      expect(retryHint('DAILY_LIMIT', s)).not.toMatch(/min/);
  });
});
