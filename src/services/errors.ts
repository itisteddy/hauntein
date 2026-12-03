import type { ErrorCode } from './contracts';

/** What the UI can offer when a service is unavailable. */
export type Fallback = 'demo' | 'manual';

/**
 * Heading for each error screen. Always a different sentence from the message below it.
 * Titles may be lightly mischievous. Messages follow one pattern: the plain cause, whether
 * trying again helps, then the next action.
 */
const DEFAULT_TITLE = "Boo couldn't read this plate";
const TITLES: Partial<Record<ErrorCode, string>> = {
  NOT_CONFIGURED: 'Photo reading is switched off',
  UNAVAILABLE: 'Photo reading is out of reach',
  NETWORK: 'Boo is offline',
  DAILY_LIMIT: "Boo's photo allowance is used up",
  CAP_UNAVAILABLE: 'Photo reading is on hold',
  RATE_LIMITED: 'Too many photos at once',
  TOO_LARGE: 'That photo is too big',
  NO_FOOD: 'No food found',
  FDC_UPSTREAM: 'USDA search is quiet',
  VISION_UPSTREAM: 'The photo reader is quiet',
};

export function errorTitle(code?: ErrorCode): string {
  return (code && TITLES[code]) || DEFAULT_TITLE;
}

export function errorMessage(code: ErrorCode): string {
  return MESSAGES[code];
}

/** One message per code: plain cause, retry statement, next action. Never blames the user. */
const MESSAGES: Record<ErrorCode, string> = {
  NOT_CONFIGURED:
    "Photo reading and food search aren't switched on for this site yet. Trying again won't help. Try Demo Mode, or add the meal by hand.",
  BAD_REQUEST:
    "Boo sent a request that couldn't be used. Trying again won't help. Add the meal by hand.",
  METHOD_NOT_ALLOWED:
    "Boo sent a request that couldn't be used. Trying again won't help. Add the meal by hand.",
  TOO_LARGE:
    "That photo is too large to send. Trying again with the same photo won't help. Take a closer shot, or add the meal by hand.",
  RATE_LIMITED:
    'Too many requests came in at once. Try again in a moment, or add the meal by hand.',
  DAILY_LIMIT:
    "The photo budget is used up. Trying again won't help until it resets. Add the meal by hand, or try Demo Mode.",
  CAP_UNAVAILABLE:
    "Boo can't check the photo budget right now, so photo reading is paused. Try again in a few minutes, or add the meal by hand.",
  NO_FOOD:
    "Boo didn't find food in this photo. Try again with better light, or add the meal by hand.",
  VISION_SCHEMA:
    "The photo reader's answer wasn't usable. Try again with better light, or add the meal by hand.",
  VISION_UPSTREAM:
    "The photo reader didn't answer. Try again in a moment, or add the meal by hand.",
  FDC_UPSTREAM: "USDA food search didn't answer. Try again in a moment, or enter the food by hand.",
  NETWORK:
    "Boo can't reach the internet. Check your connection and try again, or add the meal by hand.",
  UNAVAILABLE:
    "Photo reading and food search aren't available here. Trying again won't help. Try Demo Mode, or add the meal by hand.",
};

const FALLBACKS: Record<ErrorCode, Fallback[]> = {
  NOT_CONFIGURED: ['demo', 'manual'],
  BAD_REQUEST: ['manual'],
  METHOD_NOT_ALLOWED: ['manual'],
  TOO_LARGE: ['manual'],
  RATE_LIMITED: ['manual'],
  DAILY_LIMIT: ['manual', 'demo'],
  CAP_UNAVAILABLE: ['manual', 'demo'],
  NO_FOOD: ['manual'],
  VISION_SCHEMA: ['manual'],
  VISION_UPSTREAM: ['manual'],
  FDC_UPSTREAM: ['manual'],
  NETWORK: ['demo', 'manual'],
  UNAVAILABLE: ['demo', 'manual'],
};

export class ServiceError extends Error {
  readonly fallbacks: Fallback[];
  constructor(
    readonly code: ErrorCode,
    readonly retryAfter?: number,
  ) {
    super(MESSAGES[code]);
    this.name = 'ServiceError';
    this.fallbacks = FALLBACKS[code];
  }
}
