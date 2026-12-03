import type { Page } from '@playwright/test';
import { checkScreen, expect, onboard, openTab, test } from './support';

const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

const statuses = (page: Page) =>
  page.getByTestId('trail-day').evaluateAll((els) => els.map((e) => e.getAttribute('data-status')));

test.describe('haunting trail and week banished', () => {
  test('in-progress week: seven days, icon plus text, today marked, detail on select', async ({
    page,
    guard,
  }, testInfo) => {
    await page.goto('/?demo=1');
    await openTab(page, 'Ghost Week');
    expect(await statuses(page)).toEqual([
      'HAUNTING',
      'BANISHED',
      'LINGERING',
      'AHEAD',
      'AHEAD',
      'AHEAD',
      'AHEAD',
    ]);
    const labels = page.getByTestId('trail-label');
    await expect(labels).toHaveText([
      'Haunting',
      'Banished',
      'Lingering',
      'Ahead',
      'Ahead',
      'Ahead',
      'Ahead',
    ]);
    // Every row has an icon as well as its text label.
    await expect(page.getByTestId('trail-day').locator('svg.trail-icon')).toHaveCount(7);
    await expect(page.getByTestId('trail').getByText('Today')).toHaveCount(1);
    await expect(page.getByRole('button', { name: /^Day 2, \w+ ?: ?Banished$/ })).toBeVisible();
    await expect(
      page.getByRole('button', { name: /^Day 3, \w+ ?(Today)? ?: ?Lingering$/ }),
    ).toBeVisible();

    const summary = page.getByTestId('week-summary');
    await expect(summary).toHaveAttribute('data-week-banished', 'false');
    await expect(page.getByTestId('week-summary-text')).toHaveText(
      '1 of 3 logged days Banished at the low estimate.',
    );
    await expect(page.getByTestId('week-boo')).toHaveCount(0);
    await expect(page.getByTestId('week-summary-status')).toHaveText('');

    await expect(page.getByTestId('trail-detail')).toBeHidden();
    await page.getByRole('button', { name: /^Day 3/ }).click();
    const detail = page.getByTestId('trail-detail');
    await expect(detail).toContainText(/Logged \d+–\d+ g\./);
    await expect(detail).toContainText('Your target is inside the range');
    await expect(detail).not.toContainText(/0–\d+ g to go/);
    await page.getByRole('button', { name: /^Day 4/ }).click();
    await expect(detail).toContainText('Still to come.');

    expect(guard.apiRequests).toEqual([]);
    expect(await noOverflow(page)).toBe(true);
    await checkScreen(page, testInfo, 'trail', '1-in-progress');
  });

  test('banished week payoff: calm summary, low-estimate wording, polite status', async ({
    page,
    guard,
  }, testInfo) => {
    await page.goto('/?demo=1&week=banished');
    await openTab(page, 'Ghost Week');
    expect((await statuses(page)).slice(0, 3)).toEqual(['BANISHED', 'BANISHED', 'BANISHED']);
    await expect(page.getByTestId('week-summary')).toHaveAttribute('data-week-banished', 'true');
    await expect(page.getByRole('heading', { name: 'Week banished', level: 2 })).toBeVisible();
    await expect(page.getByTestId('week-summary-text')).toHaveText(
      'Every logged day cleared the target at the low estimate. 3 logged days.',
    );
    await expect(page.getByTestId('week-boo')).toHaveAttribute('data-state', 'BANISHED');
    const status = page.getByTestId('week-summary-status');
    await expect(status).toHaveAttribute('role', 'status');
    await expect(status).toContainText('Week banished: every logged day cleared the target');
    await expect(page.getByTestId('week')).toBeVisible();
    const text = await page.getByTestId('week-summary').innerText();
    expect(text).not.toMatch(/muscle|weight|health|prevent|treat|will /i);
    expect(guard.apiRequests).toEqual([]);
    expect(await noOverflow(page)).toBe(true);
    await checkScreen(page, testInfo, 'trail', '2-banished');
  });

  test('the banished variant only exists in Demo Mode', async ({ page }) => {
    await page.goto('/?week=banished');
    await page.getByRole('button', { name: 'I understand' }).click();
    await expect(page.getByTestId('demo-badge')).toHaveCount(0);
    await expect(page.getByTestId('week-boo')).toHaveCount(0);
  });

  test('reduced motion: static banished badge with the same text', async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?demo=1&week=banished');
    await openTab(page, 'Ghost Week');
    await expect(page.getByTestId('week-boo')).toHaveAttribute('data-motion', 'reduced');
    await expect(page.getByTestId('week-boo-badge')).toBeVisible();
    await expect(page.getByTestId('week-boo-spark')).toHaveCount(0);
    await expect(page.getByTestId('week-summary-text')).toContainText('low estimate');
    await checkScreen(page, testInfo, 'trail', '3-banished-reduced');
  });

  test('calendar-week fallback shows a trail with an empty-week prompt', async ({
    page,
  }, testInfo) => {
    await onboard(page, { cadence: 'Daily', target: '100 g' });
    await openTab(page, 'Ghost Week');
    const trail = page.getByTestId('trail');
    await expect(page.getByTestId('trail-day')).toHaveCount(7);
    await expect(trail).toContainText('Monday');
    await expect(trail).toContainText('Sunday');
    await expect(trail).not.toContainText('Day 1');
    await expect(page.getByTestId('ring')).toHaveCount(0);
    await expect(page.getByTestId('week-summary-text')).toContainText('No meals logged this week');
    await expect(page.getByTestId('week-summary').getByRole('alert')).toHaveCount(0);
    await page.getByRole('button', { name: 'Log a meal' }).click();
    await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
    expect(await noOverflow(page)).toBe(true);
    await openTab(page, 'Ghost Week');
    await checkScreen(page, testInfo, 'trail', '4-calendar-empty');
  });

  test('check-in still works next to the trail', async ({ page }) => {
    await page.goto('/?demo=1&week=banished');
    await openTab(page, 'Ghost Week');
    await page.getByRole('radio', { name: 'More hungry' }).check();
    await expect(page.getByTestId('checkin-status')).toHaveText("Today's check-in: more hungry.");
    await expect(page.getByTestId('week-summary')).toHaveAttribute('data-week-banished', 'true');
  });
});
