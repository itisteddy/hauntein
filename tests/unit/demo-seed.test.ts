import { describe, expect, it } from 'vitest';
import { buildDemoData } from '../../src/demo/seed';
import { ghostState } from '../../src/domain/ghost';
import { mealProtein } from '../../src/domain/model';
import { sum } from '../../src/domain/interval';

describe('demo seed', () => {
  const today = '2026-10-14';
  const data = buildDemoData(today);
  const todays = data.meals.filter((m) => m.localDate === today);

  it('seeds meals for today with a real range, so Today opens Lingering', () => {
    expect(todays.length).toBeGreaterThan(0);
    const eaten = sum(todays.map(mealProtein));
    expect(eaten.hi).toBeGreaterThan(eaten.lo);
    expect(ghostState(data.settings.targetGrams!, eaten)).toBe('LINGERING');
  });

  it('keeps the 14 prior days and has no dose amount fields', () => {
    const prior = new Set(data.meals.filter((m) => m.localDate !== today).map((m) => m.localDate));
    expect(prior.size).toBe(14);
    expect(Object.keys(data.settings).join()).not.toMatch(/dose(?!Weekday)|strength|time/i);
  });
});
