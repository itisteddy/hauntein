import { z } from 'zod';
import { interval, type Interval } from '../domain/interval';

/** Largest image body the services accept after client downscaling (requirement 12.1). */
export const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
/** Rate limit per client IP (requirement 12.2). */
export const RATE_LIMIT = { max: 20, windowMs: 10 * 60 * 1000 } as const;

export const ERROR_CODES = [
  'NOT_CONFIGURED',
  'BAD_REQUEST',
  'METHOD_NOT_ALLOWED',
  'TOO_LARGE',
  'RATE_LIMITED',
  'DAILY_LIMIT',
  'CAP_UNAVAILABLE',
  'NO_FOOD',
  'VISION_SCHEMA',
  'VISION_UPSTREAM',
  'FDC_UPSTREAM',
  // Client-only codes.
  'NETWORK',
  'UNAVAILABLE',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.enum(ERROR_CODES),
    message: z.string(),
    retryAfter: z.number().optional(),
  }),
});
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;

const MAX_PORTION_G = 3000;

/** Strict shape of one food candidate. Unknown keys (protein, calories, macros, ...) are stripped. */
export const foodCandidateSchema = z
  .object({
    label: z
      .string()
      .transform((s) => s.trim())
      .pipe(z.string().min(1).max(80)),
    portionG: z
      .object({
        lo: z.number().finite().min(0).max(MAX_PORTION_G),
        hi: z.number().finite().min(0).max(MAX_PORTION_G),
      })
      .refine((p) => p.lo <= p.hi, 'portionG.lo must not exceed hi'),
    confidence: z.number().finite().min(0).max(1),
  })
  .transform((c) => ({
    label: c.label,
    portionG: interval(c.portionG.lo, c.portionG.hi),
    confidence: c.confidence,
  }));

export interface FoodCandidate {
  label: string;
  portionG: Interval;
  confidence: number;
}

export const foodCandidatesSchema = z.object({
  items: z.array(foodCandidateSchema).max(12),
});

/**
 * Property 12 sanitizer. Returns only `{ label, portionG, confidence }` per item, or null
 * when the object does not conform. Any other key at any level is dropped.
 */
export function sanitizeCandidates(raw: unknown): FoodCandidate[] | null {
  const parsed = foodCandidatesSchema.safeParse(raw);
  return parsed.success ? parsed.data.items : null;
}

export const visionRequestSchema = z.object({
  image: z.string().min(1),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
});

export const visionResponseSchema = z.object({ items: z.array(foodCandidateSchema) });

export interface FdcMatch {
  fdcId: number;
  description: string;
  dataType: string;
  proteinPer100g: number;
}

export const fdcMatchSchema = z.object({
  fdcId: z.number().int().positive(),
  description: z.string(),
  dataType: z.string(),
  proteinPer100g: z.number().finite().min(0),
});

export const fdcResponseSchema = z.object({ matches: z.array(fdcMatchSchema).max(5) });
