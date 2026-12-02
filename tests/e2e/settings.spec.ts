import { readFileSync } from 'node:fs';
import { checkScreen, expect, onboard, openTab, test } from './support';

test.describe('settings, export, delete, pause, about', () => {
  test.beforeEach(async ({ page }) => {
    await onboard(page, { cadence: 'Weekly injection', weekday: 'Monday', target: '100 g' });
    await page.getByRole('button', { name: 'Add by hand' }).click();
    await page
      .getByLabel('Food', { exact: true })
      .selectOption({ label: 'Egg, whole, hard-boiled' });
    await page.getByLabel('Amount (g)').fill('100');
    await page.getByRole('button', { name: 'Add food' }).click();
    await page.getByRole('button', { name: 'Log this meal' }).click();
    await expect(page.getByRole('region', { name: 'Logged today' })).toBeVisible();
    await openTab(page, 'Settings');
  });

  test('changing the target persists', async ({ page }, testInfo) => {
    await checkScreen(page, testInfo, 'settings', '1-main');
    await page.getByRole('radio', { name: '80 g', exact: true }).check();
    await page.getByRole('button', { name: 'Save target' }).click();
    await expect(page.getByTestId('target-saved')).toHaveText('Target saved.');
    await expect(page.getByTestId('current-target')).toHaveText('Current target: 80 g.');
    await page.reload();
    await expect(page.getByTestId('eaten')).toContainText('of 80 g');
  });

  test('settings refuse a target above 2.0 g/kg', async ({ page }) => {
    await page.getByLabel('Weight in kg (optional)').fill('50');
    await page.getByRole('radio', { name: 'Custom grams' }).check();
    await page.getByLabel('Custom target (g per day)').fill('150');
    await page.getByRole('button', { name: 'Save target' }).click();
    await expect(page.getByTestId('target-message')).toContainText("aren't available here");
    await expect(page.getByTestId('current-target')).toHaveText('Current target: 100 g.');
  });

  test('cadence can be changed and the weekday field follows it', async ({ page }) => {
    await expect(page.getByLabel('Weekday of your weekly injection')).toHaveValue('1');
    await page.getByRole('radio', { name: 'Daily' }).check();
    await expect(page.getByLabel('Weekday of your weekly injection')).toHaveCount(0);
  });

  test('export downloads JSON with settings, meals and check-ins and no dose fields', async ({
    page,
  }) => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export my data' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('hauntein-export.json');
    const text = readFileSync((await download.path())!, 'utf8');
    const data = JSON.parse(text);
    expect(data.app).toBe('hauntein');
    expect(data.settings).toMatchObject({ cadence: 'weekly', doseWeekday: 1, targetGrams: 100 });
    expect(data.meals).toHaveLength(1);
    expect(data.meals[0].items[0].label).toBe('Egg, whole, hard-boiled');
    expect(data.checkins).toEqual([]);
    expect(Object.keys(data.settings).filter((k) => /dose|mg|strength|time/i.test(k))).toEqual([
      'doseWeekday',
    ]);
  });

  test('delete all asks first, can be cancelled, then returns to onboarding', async ({
    page,
  }, testInfo) => {
    await page.getByRole('button', { name: 'Delete all data' }).click();
    const confirm = page.getByTestId('confirm-delete');
    await expect(confirm).toBeVisible();
    await expect(page.getByRole('button', { name: 'Keep my data' })).toBeFocused();
    await checkScreen(page, testInfo, 'settings', '2-confirm-delete');

    await page.getByRole('button', { name: 'Keep my data' }).click();
    await expect(confirm).toHaveCount(0);
    await openTab(page, 'Today');
    await expect(page.getByRole('region', { name: 'Logged today' })).toBeVisible();

    await openTab(page, 'Settings');
    await page.getByRole('button', { name: 'Delete all data' }).click();
    await page.getByRole('button', { name: 'Yes, delete everything' }).click();
    await expect(
      page.getByRole('heading', { name: 'Welcome to Hauntein', level: 1 }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Welcome to Hauntein', level: 1 }),
    ).toBeVisible();
    const rows = await page.evaluate(
      () =>
        new Promise<number[]>((resolve) => {
          const req = indexedDB.open('hauntein');
          req.onsuccess = () => {
            const db = req.result;
            const names = ['settings', 'meals', 'checkins'];
            const counts: number[] = [];
            const tx = db.transaction(names, 'readonly');
            names.forEach(
              (n) =>
                (tx.objectStore(n).count().onsuccess = (e) =>
                  counts.push((e.target as IDBRequest<number>).result)),
            );
            tx.oncomplete = () => resolve(counts);
          };
        }),
    );
    expect(rows).toEqual([0, 0, 0]);
  });

  test('pause tracking hides the meter and suggestions until resumed', async ({
    page,
  }, testInfo) => {
    await page.getByRole('switch', { name: 'Pause tracking' }).check();
    await openTab(page, 'Today');
    await expect(page.getByTestId('meter')).toHaveCount(0);
    await expect(page.getByTestId('suggestion')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Snap a meal' })).toHaveCount(0);
    await expect(page.getByText('Tracking is paused', { exact: true }).first()).toBeVisible();
    await checkScreen(page, testInfo, 'settings', '3-paused-today');
    await page.reload();
    await expect(page.getByTestId('meter')).toHaveCount(0); // survives a reload
    await page.getByRole('button', { name: 'Resume tracking' }).click();
    await expect(page.getByTestId('meter')).toBeVisible();
  });

  test('about shows the disclaimer and the USDA credit', async ({ page }, testInfo) => {
    await page.getByRole('button', { name: 'About Hauntein' }).click();
    await expect(page.getByRole('heading', { name: 'About Hauntein', level: 1 })).toBeVisible();
    await expect(page.getByTestId('about-disclaimer')).toContainText(
      'does not give medical or dosing advice',
    );
    await expect(page.getByTestId('about-disclaimer')).toContainText('talk to your care team');
    await expect(page.getByTestId('usda-credit')).toHaveText(
      'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central.',
    );
    await checkScreen(page, testInfo, 'settings', '4-about');
    await page.getByRole('button', { name: 'Back to Settings' }).click();
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  });
});
