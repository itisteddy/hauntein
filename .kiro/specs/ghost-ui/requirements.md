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
