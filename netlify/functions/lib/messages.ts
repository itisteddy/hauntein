/**
 * User-facing messages returned by the functions. One voice: the plain cause, whether trying again
 * helps, then the next action. No env values or keys ever appear here.
 */
export const FN_MESSAGES = {
  VISION_NOT_CONFIGURED:
    "Photo reading isn't switched on for this site yet. Trying again won't help. Try Demo Mode, or add the meal by hand.",
  FDC_NOT_CONFIGURED:
    "Food search isn't switched on for this site yet. Trying again won't help. Try Demo Mode, or enter the food by hand.",
  VISION_METHOD:
    "This address only takes photo requests. Trying again won't help. Add the meal by hand.",
  FDC_METHOD:
    "This address only takes food searches. Trying again won't help. Enter the food by hand.",
  RATE_LIMITED:
    'Too many requests came in at once. Try again in a moment, or add the meal by hand.',
  TOO_LARGE:
    "That photo is too large to send. Trying again with the same photo won't help. Take a closer shot, or add the meal by hand.",
  VISION_BAD_REQUEST:
    "The photo request wasn't usable. Trying again won't help. Add the meal by hand.",
  FDC_BAD_QUERY:
    "The food search needs between 1 and 100 characters. Trying again with the same text won't help. Enter a shorter name, or the food by hand.",
  CAP_UNAVAILABLE:
    "Boo can't check the photo budget right now, so photo reading is paused. Try again in a few minutes, or add the meal by hand.",
  DAILY_LIMIT:
    "The photo budget is used up. Trying again won't help until it resets. Add the meal by hand, or try Demo Mode.",
  VISION_UPSTREAM:
    "The photo reader didn't answer. Try again in a moment, or add the meal by hand.",
  NO_FOOD:
    "Boo didn't find food in this photo. Try again with better light, or add the meal by hand.",
  VISION_SCHEMA:
    "The photo reader's answer wasn't usable. Try again with better light, or add the meal by hand.",
  FDC_UPSTREAM: "USDA food search didn't answer. Try again in a moment, or enter the food by hand.",
} as const;
