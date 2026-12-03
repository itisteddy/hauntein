import { checkScreen, expect, onboard, openTab, test } from './support';

test.describe('ghost week', () => {
  test('ring with seven segments, hit rates after 14 days, own-pattern wording', async ({
    page,
  }, testInfo) => {
    await page.goto('/?demo=1');
    await openTab(page, 'Ghost Week');
    const segs = page.getByTestId('ring-segment');
    await expect(segs).toHaveCount(7);
    // Demo seed: today is cycle day 3; days 1-2 are logged, day 3 has the two seeded meals (Lingering), days 4-7 are ahead.
    expect(await segs.evaluateAll((els) => els.map((e) => e.getAttribute('data-state')))).toEqual([
      'HAUNTING',
      'BANISHED',
      'LINGERING',
      'UPCOMING',
      'UPCOMING',
      'UPCOMING',
      'UPCOMING',
    ]);
    await expect(segs.nth(2)).toHaveAttribute('data-today', 'true');
    await expect(page.getByTestId('ring')).toHaveAttribute('aria-label', /Day 2 \(.+\): Banished/);
    await expect(page.getByTestId('week-list').getByRole('listitem')).toHaveCount(7);
    await expect(page.getByTestId('hit-rate')).toHaveCount(7);
    await expect(page.getByTestId('hit-rate').first()).toHaveText(
      /banished at the low estimate on \d of \d logged days/,
    );
    await expect(page.getByTestId('hit-rate-wait')).toHaveCount(0);
    await expect(page.getByTestId('patterns')).toContainText('your own observations');
    await expect(page.getByTestId('patterns')).not.toContainText(
      /change your dose|adjust your dose/i,
    );
    await checkScreen(page, testInfo, 'week', '1-ring-demo');
  });

  test('one-tap check-in is saved and shown', async ({ page }, testInfo) => {
    await page.goto('/?demo=1');
    await openTab(page, 'Ghost Week');
    await expect(page.getByRole('radio', { name: /hungry|Usual/ })).toHaveCount(3);
    await expect(page.getByTestId('checkin-status')).toHaveText('No check-in yet today.');
    await page.getByRole('radio', { name: 'Less hungry' }).check();
    await expect(page.getByTestId('checkin-status')).toHaveText("Today's check-in: less hungry.");
    await expect(page.getByTestId('cycle-stat').nth(2)).toContainText('less hungry 1');
    await checkScreen(page, testInfo, 'week', '2-checkin');
  });

  test('check-ins feed the appetite hint into Today suggestions', async ({ page }, testInfo) => {
    await page.goto('/?demo=1');
    await expect(page.getByTestId('hint-note')).toHaveCount(0);
    await openTab(page, 'Ghost Week');
    await page.getByRole('radio', { name: 'Less hungry' }).check();
    await openTab(page, 'Today');
    await expect(page.getByTestId('hint-note')).toContainText('smaller, drinkable ideas');
    await checkScreen(page, testInfo, 'week', '3-hint-small');
    await openTab(page, 'Ghost Week');
    await page.getByRole('radio', { name: 'More hungry' }).check();
    await openTab(page, 'Today');
    await expect(page.getByTestId('hint-note')).toContainText('bigger idea');
    await openTab(page, 'Ghost Week');
    await page.getByRole('radio', { name: 'Usual' }).check();
    await openTab(page, 'Today');
    await expect(page.getByTestId('hint-note')).toHaveCount(0);
  });

  test('weekly with fewer than 14 days waits for hit rates', async ({ page }, testInfo) => {
    await onboard(page, { cadence: 'Weekly injection', weekday: 'Tuesday', target: '100 g' });
    await openTab(page, 'Ghost Week');
    await expect(page.getByTestId('ring')).toBeVisible();
    await expect(page.getByTestId('hit-rate-wait')).toHaveText(
      'Patterns appear after 14 days of logs. You have 0 so far.',
    );
    await expect(page.getByTestId('hit-rate')).toHaveCount(0);
    await checkScreen(page, testInfo, 'week', '4-wait-for-14-days');
  });

  test('a check-in persists across a reload', async ({ page }) => {
    await onboard(page, { cadence: 'Weekly injection', weekday: 'Monday', target: '80 g' });
    await openTab(page, 'Ghost Week');
    await page.getByRole('radio', { name: 'More hungry' }).check();
    // The screen updates at once and the write follows; wait for the row before reloading.
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            new Promise<number>((resolve) => {
              const req = indexedDB.open('hauntein');
              req.onsuccess = () => {
                const c = req.result.transaction('checkins').objectStore('checkins').count();
                c.onsuccess = () => resolve(c.result);
              };
            }),
        ),
      )
      .toBe(1);
    await page.reload();
    await openTab(page, 'Ghost Week');
    await expect(page.getByRole('radio', { name: 'More hungry' })).toBeChecked();
  });

  test('other cadences hide the cycle ring and use the calendar week', async ({
    page,
  }, testInfo) => {
    await onboard(page, { cadence: 'Daily', target: '100 g' });
    await openTab(page, 'Ghost Week');
    await expect(page.getByTestId('ring')).toHaveCount(0);
    await expect(page.getByTestId('patterns')).toHaveCount(0);
    await expect(page.getByTestId('calendar-ring')).toBeVisible();
    await expect(page.getByTestId('ring-segment')).toHaveCount(7);
    await expect(page.getByTestId('week-list')).toContainText('Monday');
    await expect(page.getByTestId('week-list')).toContainText('Sunday');
    await expect(page.getByTestId('week-list')).not.toContainText('Day 1');
    await checkScreen(page, testInfo, 'week', '5-calendar-fallback');
  });

  test('weekly without a weekday falls back to the calendar week with a nudge', async ({
    page,
  }) => {
    await onboard(page, { cadence: 'Weekly injection', target: '100 g' });
    await openTab(page, 'Ghost Week');
    await expect(page.getByTestId('weekday-missing')).toBeVisible();
    await expect(page.getByTestId('calendar-ring')).toBeVisible();
  });
});
