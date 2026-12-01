---
inclusion: fileMatch
fileMatchPattern: "src/domain/**"
---

# Nutrition math

All protein quantities are intervals, not scalars (except a chosen daily target, which is a single gram amount).

## Interval

- An `Interval` is `{ lo, hi }` in grams, with `0 ≤ lo ≤ hi`, finite numbers only.
- Construct through a helper that throws on NaN, negatives, or `lo > hi`.
- Addition is bound-wise: `sum.lo = Σ lo`, `sum.hi = Σ hi`. Empty sum is `[0, 0]`.
- Protein for an item is `scale(portionGrams, proteinPer100g) = portion * proteinPer100g / 100`.
- Grams are floats in the domain. Round to whole grams only at display time. If rounded lo equals rounded hi, display a single number (`20 g`); otherwise `18–27 g`.

## Gap and ghost

- `gap = [max(0, target − eaten.hi), max(0, target − eaten.lo)]`.
- `BANISHED` when `eaten.lo ≥ target`. `HAUNTING` when `eaten.hi < target`. `LINGERING` otherwise.
- Tightening a portion (S / M / L) must not widen the interval and must stay inside the original, except a user-weighed amount, which may fall outside because the scale wins.

## Suggestions

- Prefer combinations of at most three curated foods whose summed *lower* protein is at least `gap.hi`.
- If none exist, return the best partial combination and mark it `partial`.
- Honor exclusion tags. Be deterministic (stable tie-breaks).

## Sources

- `proteinPer100g` comes from USDA FoodData Central, never from a language model.
- Do not invent FDC IDs or nutrient values in fixtures that claim to be verified. Verified fixtures must come from the USDA MCP tools or recorded API responses.
