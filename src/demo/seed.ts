import type { Checkin, Weekday } from '../domain/cycle';
import { weekdayOf } from '../domain/cycle';
import type { LocalDate } from '../domain/ghost';
import type { LoggedMeal, Settings } from '../domain/model';
import { addDays } from '../services/clock';
import { curatedSearch } from '../services/match';
import { SAMPLE_MEALS } from './samples';

/** Whole-day protein for the 14 seeded days, most recent first (grams, fixture values). */
const DAY_GRAMS = [125, 72, 115, 118, 58, 112, 88, 130, 66, 99, 121, 80, 119, 70];
const CHICKEN_PER_100G = 31.02;

/** Portion of the second seeded meal for today (grams, fixture values). */
const TODAY_CHICKEN_G = { lo: 100, hi: 160 };

/**
 * Two meals for today so Demo Mode opens in a Lingering state with a visible range and fog:
 * the yogurt, egg and tuna sample, plus a roasted chicken portion. Protein per 100 g comes from
 * the bundled USDA-derived list, as it does when the same sample is logged by hand.
 */
function todaysMeals(today: LocalDate, variant: DemoWeekVariant): LoggedMeal[] {
  const plate = SAMPLE_MEALS[0];
  const plateItems = plate.items.flatMap((c, i) => {
    const m = curatedSearch(c.label)[0];
    return m
      ? [
          {
            id: `demo-today-1-${i}`,
            label: c.label,
            fdcId: m.fdcId,
            fdcDescription: m.description,
            proteinPer100g: m.proteinPer100g,
            portionG: c.portionG,
            confidence: c.confidence,
            source: 'vision' as const,
          },
        ]
      : [];
  });
  const chicken = curatedSearch('Roasted chicken breast')[0];
  const extra: LoggedMeal[] =
    variant === 'banished'
      ? [
          {
            id: 'demo-today-3',
            at: `${today}T12:00:00.000Z`,
            localDate: today,
            items: [
              {
                id: 'demo-today-3-0',
                label: 'Chicken breast',
                fdcId: chicken.fdcId,
                fdcDescription: chicken.description,
                proteinPer100g: chicken.proteinPer100g,
                portionG: BANISHED_WEEK_EXTRA_G,
                source: 'manual' as const,
              },
            ],
          },
        ]
      : [];
  return [
    ...extra,
    {
      id: 'demo-today-1',
      at: `${today}T08:00:00.000Z`,
      localDate: today,
      items: plateItems,
    },
    {
      id: 'demo-today-2',
      at: `${today}T09:00:00.000Z`,
      localDate: today,
      items: [
        {
          id: 'demo-today-2-0',
          label: 'Chicken breast',
          fdcId: chicken.fdcId,
          fdcDescription: chicken.description,
          proteinPer100g: chicken.proteinPer100g,
          portionG: TODAY_CHICKEN_G,
          source: 'manual' as const,
        },
      ],
    },
  ];
}

export type DemoWeekVariant = 'default' | 'banished';

/**
 * Seed variation for `?demo=1&week=banished`: a third meal today and higher totals for the two
 * logged days before it, so every logged day of the current cycle clears the target at the low end.
 */
const BANISHED_WEEK_EXTRA_G = { lo: 300, hi: 360 };
const BANISHED_WEEK_DAY_GRAMS = [125, 118];

export interface DemoData {
  settings: Settings;
  meals: LoggedMeal[];
  checkins: Checkin[];
}

/** Settings, 14 days of logs before `today` (Ghost Week hit rates), and two meals for today. */
export function buildDemoData(today: LocalDate, variant: DemoWeekVariant = 'default'): DemoData {
  // Today is cycle day 3.
  const doseWeekday: Weekday = weekdayOf(addDays(today, -2));
  const dayGrams =
    variant === 'banished'
      ? [...BANISHED_WEEK_DAY_GRAMS, ...DAY_GRAMS.slice(BANISHED_WEEK_DAY_GRAMS.length)]
      : DAY_GRAMS;
  const meals: LoggedMeal[] = dayGrams.map((grams, i) => {
    const day = addDays(today, -(i + 1));
    const portion = (g: number) => (g / CHICKEN_PER_100G) * 100;
    return {
      id: `demo-${day}`,
      at: `${day}T12:00:00.000Z`,
      localDate: day,
      items: [
        {
          id: `demo-${day}-1`,
          label: 'Chicken breast',
          fdcId: 171477,
          fdcDescription: 'Chicken breast, roasted',
          proteinPer100g: CHICKEN_PER_100G,
          portionG: { lo: portion(grams * 0.9), hi: portion(grams * 1.1) },
          source: 'manual',
        },
      ],
    };
  });
  // Yesterday and eight days ago are both cycle day 2, and both are marked "less hungry".
  const checkins: Checkin[] = [
    { localDate: addDays(today, -1), hunger: 'less' },
    { localDate: addDays(today, -8), hunger: 'less' },
    { localDate: addDays(today, -5), hunger: 'usual' },
    { localDate: addDays(today, -4), hunger: 'more' },
  ];
  return {
    settings: {
      id: 'singleton',
      acknowledgedDisclaimerAt: new Date(0).toISOString(),
      cadence: 'weekly',
      doseWeekday,
      target: { kind: 'preset', grams: 100 },
      targetGrams: 100,
      kidneyFlag: false,
      excluded: [],
      pauseTracking: false,
      demo: true,
    },
    meals: [...todaysMeals(today, variant), ...meals],
    checkins,
  };
}
