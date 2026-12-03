import type { GhostState } from '../domain/ghost';
import type { FoodTag } from '../domain/suggest';

export const DISCLAIMER =
  'Hauntein is for food logging and education. It does not give medical or dosing advice. Please talk to your care team about your protein needs and your medication.';

export const DEMO_DISCLAIMER =
  'Demo Mode. Hauntein is for food logging and education. It does not give medical or dosing advice. Talk to your care team about your protein needs and your medication.';

export const USDA_CREDIT =
  'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central.';

export const FREE_TIER_NOTICE =
  'Photos sent for reading may be used by the model provider to improve its models while a free-tier model is in use. Hauntein shrinks the photo, strips its metadata, and does not store it.';

export const STATE_LABEL: Record<GhostState, string> = {
  BANISHED: 'Banished',
  LINGERING: 'Lingering',
  HAUNTING: 'Haunting',
};

export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const TAG_LABEL: Record<FoodTag, string> = {
  dairy: 'Dairy',
  meat: 'Meat',
  fish: 'Fish',
  egg: 'Eggs',
  soy: 'Soy',
  nuts: 'Nuts',
  gluten: 'Gluten',
  plant: 'Plant-based foods',
};

export const CADENCE_LABEL = {
  weekly: 'Weekly injection',
  daily: 'Daily',
  undisclosed: 'Prefer not to say',
} as const;

/** Headline for each meal reaction. Descriptive only: no praise, no scolding. */
export const REACTION_HEADLINE = {
  BANISHED_BY_MEAL: 'Banished by this meal',
  BIG: 'Boo recoils. The low end moved a lot.',
  SOME: 'Boo shifts back. The low end moved.',
  CALM: 'Boo takes note. Logged and counted.',
} as const;

export const REACTION_REMINDER = 'Only the low end counts toward banishing the ghost.';
