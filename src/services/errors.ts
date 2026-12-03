import type { ErrorCode } from './contracts';

/** What the UI can offer when a service is unavailable. */
export type Fallback = 'demo' | 'manual';

/** Heading for each error screen. Always a different sentence from the message below it. */
const DEFAULT_TITLE = "The spirits couldn't read this plate";
const TITLES: Partial<Record<ErrorCode, string>> = {
  DAILY_LIMIT: "Boo's photo allowance is used up",
  CAP_UNAVAILABLE: 'Boo is resting from photos',
};

export function errorTitle(code?: ErrorCode): string {
  return (code && TITLES[code]) || DEFAULT_TITLE;
}

export function errorMessage(code: ErrorCode): string {
  return MESSAGES[code];
}

/** Themed, actionable message per code. Wording is descriptive and never blames the user. */
const MESSAGES: Record<ErrorCode, string> = {
  NOT_CONFIGURED:
    'Photo and food lookup are not set up on this server. Try Demo Mode, or add the meal by hand.',
  BAD_REQUEST: "The spirits couldn't make sense of that request. Add the meal by hand?",
  METHOD_NOT_ALLOWED: "The spirits couldn't make sense of that request. Add the meal by hand?",
  TOO_LARGE: 'That photo is too large to send. Try a closer shot, or add it by hand.',
  RATE_LIMITED: 'Boo needs a short breather. Try again in a moment, or add the meal by hand.',
  DAILY_LIMIT:
    'Add the meal by hand, or try Demo Mode while the photo allowance refills. Boo will keep the lantern lit.',
  CAP_UNAVAILABLE:
    'Boo lost count of the photos, so the reader is taking a breather. Add the meal by hand, or try Demo Mode.',
  NO_FOOD: "The spirits couldn't find food in this photo. Try more light, or add it by hand?",
  VISION_SCHEMA: 'Boo squinted and saw only fog. Try more light, or add it by hand?',
  VISION_UPSTREAM: 'The photo reader is resting. Try again, or add the meal by hand.',
  FDC_UPSTREAM: 'The food records are resting. Try again, or enter the food by hand.',
  NETWORK: "Boo can't reach the server. Check your connection, try Demo Mode, or add it by hand.",
  UNAVAILABLE: 'Photo and food lookup are not available here. Try Demo Mode, or add it by hand.',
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
