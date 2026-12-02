import type { Checkin, Weekday } from '../domain/cycle';
import { weekdayOf } from '../domain/cycle';
import type { LocalDate } from '../domain/ghost';
import type { LoggedMeal, Settings } from '../domain/model';
import { addDays } from '../services/clock';

/** Whole-day protein for the 14 seeded days, most recent first (grams, fixture values). */
const DAY_GRAMS = [125, 72, 115, 118, 58, 112, 88, 130, 66, 99, 121, 80, 119, 70];
const CHICKEN_PER_100G = 31.02;

export interface DemoData {
  settings: Settings;
  meals: LoggedMeal[];
  checkins: Checkin[];
}

/** Settings plus 14 days of logs before `today`, so Ghost Week hit rates are visible at once. */
export function buildDemoData(today: LocalDate): DemoData {
  // Today is cycle day 3.
  const doseWeekday: Weekday = weekdayOf(addDays(today, -2));
  const meals: LoggedMeal[] = DAY_GRAMS.map((grams, i) => {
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
    meals,
    checkins,
  };
}
