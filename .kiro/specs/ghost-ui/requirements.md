# Requirements Document

## Introduction

Ghost UI is the Hauntein user-facing app: onboarding, the daily meter, meal review, gap closers, settings, Demo Mode, privacy, and a haunted-but-calm accessible design. Domain math comes from `nutrition-engine`. Photo and FDC services come from `meal-vision-pipeline`. Ghost Week has its own spec; this spec only requires a place in the chrome for that screen.

## Requirements

### Requirement 1: Onboarding and safety acknowledgement

**User Story:** As a new User, I want a short setup that respects my health situation, so that the App's numbers fit me without giving me medical advice.

#### Acceptance Criteria

1. WHEN the User opens the App for the first time THE App SHALL show a disclaimer stating that the App is for food logging and education, does not give medical or dosing advice, and that the User should talk to their care team, and SHALL require the User to acknowledge it before continuing.
2. WHEN the User selects a medication cadence THE App SHALL offer exactly the options "weekly injection", "daily" and "prefer not to say", using no medication brand names.
3. WHEN the User selects "weekly injection" THE App SHALL ask for the dose weekday and SHALL NOT ask for a dose amount, strength or time.
4. THE App SHALL NOT collect, store or display medication dose amounts anywhere.
5. WHEN onboarding is complete THE App SHALL let the User skip any optional field and still use the App.

### Requirement 2 (UI): Target selection

**User Story:** As a User, I want to choose my protein target in the UI, with the engine's guardrails visible.

#### Acceptance Criteria

1. THE App SHALL offer preset daily targets of 80 g, 100 g and 120 g, and a custom grams field, and WHERE weight is provided a 1.2–1.6 g/kg option, using `resolveTarget` from the nutrition engine.
2. THE App SHALL show the engine's rejection or low-target notice inline.
3. WHEN the User sets the kidney-disease flag THE App SHALL NOT pre-select or recommend any target and SHALL ask for the clinician's number.
4. WHEN a target is saved THE App SHALL store it on the device only.

### Requirement 9: Privacy and data control

**User Story:** As a User, I want my health logs to stay on my device and be easy to export or delete, so that I control my data.

#### Acceptance Criteria

1. THE App SHALL store settings, meal logs and check-ins only in on-device storage (IndexedDB).
2. WHEN the User selects "Export" THE App SHALL download all stored data as a JSON file.
3. WHEN the User selects "Delete all data" and confirms THE App SHALL erase all on-device data and return to onboarding.
4. THE App SHALL NOT require an account or login.
5. THE App SHALL offer a "pause tracking" toggle that hides the meter and suggestions until it is turned off.

### Requirement 10: Demo Mode for judges

**User Story:** As a judge, I want to try the full experience instantly, so that I can evaluate the App without keys, accounts or waiting.

#### Acceptance Criteria

1. WHEN the User opens the App with the `?demo=1` parameter or taps "Try demo" THE App SHALL load Demo Mode with three sample meal photos and 14 days of pre-filled logs.
2. WHILE in Demo Mode THE App SHALL make no network calls to the Vision_Service or FDC_Service and SHALL use bundled fixture responses.
3. WHILE in Demo Mode THE App SHALL show a visible "Demo" badge.
4. WHEN the User exits Demo Mode THE App SHALL discard demo data.

### Requirement 11: Haunted, accessible design

**User Story:** As a User, I want a delightful, spooky-but-calm interface that is easy to use, so that logging feels fun and never stressful.

#### Acceptance Criteria

1. THE App SHALL meet WCAG 2.2 AA color-contrast ratios for all text and interactive elements.
2. WHERE the User's system requests reduced motion THE App SHALL disable non-essential animation.
3. THE App SHALL provide accessible names for all interactive controls and SHALL be fully operable by keyboard.
4. THE App SHALL NOT use jump scares, flashing above 3 times per second, or sudden loud sounds.
5. THE App SHALL use a guiding ghost character (Boo) to explain the next step on every primary screen.
6. WHEN an error occurs THE App SHALL show a friendly, themed message with a clear next action.

### Requirement 6 and 7 (UI): Meter, log, and suggestions

**User Story:** As a User, I want to see my day, log a meal, and accept a gap closer.

#### Acceptance Criteria

1. THE Today screen SHALL show the ghost state, a display of eaten and gap intervals, and "N–M g to go" when not Banished, using the nutrition engine.
2. WHEN Ghost_State changes to `BANISHED` THE App SHALL play a calm celebration animation, or WHERE reduced motion is preferred, a static celebration.
3. THE App SHALL NOT use language that encourages eating less, skipping meals or calorie restriction.
4. THE Meal Review screen SHALL show candidates with ranges and confidence, allow remove/rename/add, show an FDC chip with up to 5 alternatives and a source link, and allow S/M/L or weighed tightening.
5. WHILE a free-tier vision model is in use THE Meal Review SHALL show the provider-training notice.
6. WHEN Ghost_State is `LINGERING` or `HAUNTING` THE App SHALL show 1–3 suggestions from the nutrition engine and, WHEN the User accepts one, SHALL log it as a meal.
7. THE App SHALL let the User set food exclusions and SHALL never display excluded foods as suggestions.
8. About SHALL credit "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central" and repeat the disclaimer.

## Product pass: make the ghost and the honesty visible

This pass adds no features, accounts, nutrients, network calls or social functions. It makes two ideas obvious on screen: the ghost is the mechanic, and the numbers are honest. Gemini only names the food and a portion range. Protein grams come from the curated list or USDA FoodData Central. Ranges are always shown. The ghost is Banished only when the LOW end of the estimate clears the target.

### Requirement 12 (R-A): Meal reaction

**User Story:** As a User, I want to see Boo react to the meal I just logged, so that I understand how much that meal moved my day.

#### Acceptance Criteria

1. WHEN a meal is logged from photo review, manual entry, a Demo Mode sample or an accepted suggestion THE Today screen SHALL show a reaction tied to that meal, computed from the Ghost_State and the LOW-end eaten protein before and after the meal using `src/domain` helpers.
2. THE reaction SHALL scale with how far the low end moved the day, measured as the low-end gain divided by the low-end gap that existed before the meal, so that a larger share closed gives a visibly larger recoil or fade.
3. WHEN the Ghost_State becomes `BANISHED` because of the meal THE reaction SHALL be a distinct "banished by this meal" reaction.
4. WHEN the meal adds only a little (low-end gain below 15% of the prior low-end gap, or a gain of 0 g) THE reaction SHALL be calm and SHALL NOT imply the meal was too small or a failure.
5. THE reaction SHALL include one plain line that states the low-end gain and the range, for example "Counted the low end: +32 g. Could be up to +48 g." Where the low and high gain round to the same number THE line SHALL show a single figure and omit the "up to" clause.
6. WHERE the User prefers reduced motion THE reaction SHALL use no animation and SHALL show a static pose with the same text.
7. WHEN a reaction appears THE App SHALL announce its text politely through a `role="status"` live region that is present in the page before the text changes.
8. THE reaction SHALL be dismissible with a keyboard-operable control, SHALL quiet itself after a short time or when the User logs another meal or leaves Today, and SHALL NOT block or cover any control.
9. WHILE tracking is paused, or in a meal edit that does not add protein, THE App SHALL NOT show a reaction.
10. THE reaction SHALL use no language that praises or scolds the amount eaten and SHALL describe only the logged protein range.

### Requirement 13 (R-B): Clear range copy

**User Story:** As a User, I want the gap described in plain words that match the honesty rule, so that I never read "0–N g to go" and wonder what it means.

#### Acceptance Criteria

1. THE App SHALL NOT display a gap range with a lower bound of 0 (for example "0–N g to go").
2. WHEN the low estimate is at or above the target (`BANISHED`) THE App SHALL say the ghost is banished and SHALL NOT show a gap.
3. WHEN the state is `LINGERING` THE App SHALL say that the target is inside the range, state how many grams the low estimate is short, state that the high estimate is already past the target, and name the next step. Example: "Your target is inside the range: the low estimate is 12 g short, the high estimate is already past it. Tighten a portion or add a small protein to banish the ghost."
4. WHEN the state is `HAUNTING` THE App SHALL use the form "About N–M g to go" with N and M taken from `gap.lo` and `gap.hi` rounded for display. Where they round to one number THE App SHALL show "About N g to go".
5. THE shared wording SHALL come from one pure function in `src/domain` or `src/ui` that returns the headline and detail for a given target and eaten interval, so that every surface uses the same words.
6. THE shared wording SHALL be used on Today, the suggestion card, the Review totals and About (the About worked example), and on the Ghost Week day detail.
7. THE wording SHALL NOT tell the User to eat less, skip meals or follow a calorie deficit, and SHALL NOT promise an outcome.

### Requirement 14 (R-D): "How this range is made"

**User Story:** As a judge or User, I want a short explanation of where the number came from, so that I can see the app is not inventing protein from a photo.

#### Acceptance Criteria

1. THE Meal Review screen SHALL show a compact disclosure titled "How this range is made", collapsed by default.
2. THE disclosure SHALL use a native `<details>`/`<summary>` element or an equivalent that is operable by keyboard (Enter and Space), exposes its expanded state to assistive technology, and keeps a visible focus indicator.
3. WHEN expanded THE disclosure SHALL state that the photo model only named the food and a portion range, that protein comes from the curated list or USDA FoodData Central (with the existing source link visible on the item), that the range is always shown, that only the low end counts toward banishing the ghost, and that the User can change any food or portion.
4. THE disclosure SHALL NOT state or imply an accuracy percentage or a guarantee.
5. THE disclosure SHALL appear for manual and Demo Mode reviews too, with wording that does not claim a photo was read when none was.
6. THE disclosure SHALL cause no horizontal overflow at 390×844 or 1280×800 and SHALL pass axe-core.

### Requirement 15 (R-E): Error and empty-state copy

**User Story:** As a User, I want error and empty screens that are distinct, useful and lightly playful, so that a dead end still feels calm.

#### Acceptance Criteria

1. THE `DAILY_LIMIT` screen SHALL show a title and a message that are different sentences with different content. The title names the situation and the message gives the reset hint and the next actions.
2. THE App SHALL NOT repeat the same sentence in the title and the message of any error or empty state.
3. WHEN a screen has no data (no meals today, no suggestions, no week yet) THE App SHALL show short, mischievous-but-safe Boo copy and one clear next action.
4. THE copy SHALL contain no medical advice, no medical jokes, no body-related jokes and no claim beyond what the data shows, and SHALL keep the existing disclaimers.
5. Error states SHALL keep `role="alert"` and empty states SHALL NOT use `role="alert"`.

### Requirement 16 (R-F): One error voice

**User Story:** As a User, I want every failure message to say what happened, whether trying again helps, and what to do next, so that a dead end is never a guessing game.

#### Acceptance Criteria

1. EVERY user-facing error or failure message SHALL follow one pattern: (1) the plain cause in one short sentence, (2) an explicit statement of whether retrying helps, and (3) the next action. This covers `ServiceError` titles and messages in `src/services/errors.ts`, store notes, storage banners, and failure text on Review, Today and Settings.
2. THE retry statement SHALL be either "Try again in a moment." or "Trying again will not help until <condition>." and SHALL NOT be omitted.
3. THE next action SHALL name a way forward that exists, for example "Add the meal by hand, or try Demo Mode."
4. Boo MAY speak in the third person ("Boo"), and titles MAY carry light ghost mischief. Messages SHALL NOT use the words "server", "resting", "breather", "spirits", "squinted", "fog", or "lantern" to describe a failure. "Fog" remains the uncertainty visual only.
5. THE title and the message of each error SHALL be different sentences with different content.
6. THE App SHALL rewrite the copy for `VISION_SCHEMA`, `VISION_UPSTREAM`, `FDC_UPSTREAM`, `NOT_CONFIGURED`, `UNAVAILABLE`, `NETWORK`, `CAP_UNAVAILABLE`, `DAILY_LIMIT`, `RATE_LIMITED`, `NO_FOOD`, `TOO_LARGE`, `BAD_REQUEST` and `METHOD_NOT_ALLOWED` to this pattern.
7. THE copy SHALL contain no medical advice, no jokes about health or bodies, and no claim beyond what happened.
8. A unit test SHALL assert criteria 2, 4 and 5 for every `ErrorCode`, and the claims lint SHALL cover the new strings.

### Requirement 17 (R-G): Announced errors

**User Story:** As a User of a screen reader, I want errors and status messages read out when they appear, so that I do not miss a failure.

#### Acceptance Criteria

1. BLOCKING failures (the Review error screen, storage failure banners, save failures) SHALL use `role="alert"`.
2. PROGRESS and INFO messages (loading, reactions, notes, "search did not work") SHALL use `role="status"` or `aria-live="polite"`.
3. THE live region SHALL exist in the DOM before, or at the moment, its text appears, so that the text is announced.
4. Empty states SHALL NOT use `role="alert"`.
5. A test SHALL assert the role of the rendered surface for every `ErrorCode` and for each other message surface (storage banner, save failure, store note, search failure, loading).
6. THE announced messages SHALL cause no horizontal overflow at 390×844 or 1280×800 and SHALL pass axe-core.

### Requirement 18 (R-I): Explainer wording

**User Story:** As a judge or User, I want the explainer to describe the data source exactly, so that I can trust it.

#### Acceptance Criteria

1. THE meal-review explainer SHALL NOT say "bundled list".
2. THE explainer SHALL say that protein per 100 g comes from USDA FoodData Central values, and that the curated foods are checked against it (all 28 curated foods are verified against live USDA FoodData Central).
3. THE explainer SHALL state no accuracy percentage and no guarantee, and SHALL say the model never supplies protein.
4. Requirement 14.3 is read with this wording in place of "curated list or USDA FoodData Central".

### Requirement 19 (R-J): Show the math

**User Story:** As a judge or User, I want to see the multiplication behind a meal's protein range, so that I can check the number myself.

#### Acceptance Criteria

1. WHEN the "How this range is made" disclosure on Meal Review (`src/ui/Review.tsx`) is expanded, THE App SHALL print the arithmetic for the meal on screen: one row per item in the form "<item name>: <portion low>–<portion high> g × <protein per 100 g> g per 100 g = <protein low>–<protein high> g", then a total row "Meal total: <low>–<high> g", then the sentence "The low end, <low> g, is what counts toward your target."
2. THE numbers SHALL come from the same domain functions the ghost uses (`scale` and `add` in `src/domain/interval.ts`) and SHALL be formatted by a new pure function in `src/domain/mathCopy.ts`. THE UI SHALL NOT recompute any value or round differently.
3. WHEN an item has no matched protein per 100 g, THE row SHALL show only its portion range with the words "no USDA match, entered by hand", and THE App SHALL NOT multiply it. Such an item SHALL NOT add to the total.
4. FOR every Demo Mode sample and every property-generated draft, THE displayed numbers SHALL equal the values the ghost uses for the same meal (unit and property tests).
5. THE copy SHALL state arithmetic only: no accuracy claim, no percentage, no advice. It SHALL follow the one error voice (Requirement 16) where it describes a missing match, and the medical-safety steering.
6. THE panel SHALL cause no horizontal overflow at 390×844 or 1280×800, SHALL keep the existing details toggle behavior and keyboard access (Requirement 14.2), SHALL be announced as normal content (no `role="alert"`, no live region), and SHALL pass axe-core.
7. THE panel SHALL make no network call.

### Requirement 20 (R-K): Displayed ranges contain the exact range (copy)

**User Story:** As a User, I want every printed number to agree with the ghost, so that the screen never says one thing and shows another.

#### Acceptance Criteria

1. WHEN any screen prints a protein or gap Interval as whole grams, THE printed low end SHALL be the exact low rounded down (floor) and the printed high end SHALL be the exact high rounded up (ceil), so the printed range contains the exact range. THE single-number form ("20 g") SHALL be used only when `floor(lo) = ceil(hi)`.
2. WHEN a printed number is a "counted" low end (the meal reaction "Counted the low end: +N g", the math panel sentence "The low end, N g, is what counts toward your target", the "low estimate is now N g" sentence, and the Ghost Week per-day numbers), THE number SHALL be `floor(exact low)`.
3. THE copy "at or past the target" about a low end SHALL be shown only when the exact low end is at or past the target, using the same test as the ghost. THE ghost state SHALL NOT contradict visible numbers: if a screen shows a floored low end L and a target T, Banished appears only when the exact low is ≥ T, and L ≥ T always implies Banished.
4. THE change SHALL be display-only: no domain math, threshold, stored value or ghost-state decision changes.
5. THE UI SHALL use one shared formatting path: `display` and `displayLow` in `src/domain/interval.ts`, and the helpers in `reaction.ts`, `gapCopy.ts` and `mathCopy.ts`. `GhostWeek.tsx` and `ReactionStrip.tsx` SHALL render strings from those helpers and SHALL NOT round on their own.
6. THE e2e assertions SHALL be updated wherever displayed numbers change (Demo Mode samples, reactions, week trail, math panel, gap wording) and SHALL pass at 390×844 and 1280×800.

