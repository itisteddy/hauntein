import { checkScreen, expect, onboard, openTab, test } from './support';

test.describe('empty states and storage fallback', () => {
  test('Today with a target and no meals', async ({ page }, testInfo) => {
    await onboard(page, { target: '100 g' });
    await expect(page.getByTestId('empty-state')).toContainText('No meals logged yet');
    await expect(page.getByTestId('state-label')).toHaveText('Haunting');
    await expect(page.getByTestId('to-go')).toHaveText('About 100 g to go');
    await checkScreen(page, testInfo, 'states', '1-today-empty');
  });

  test('Today and Ghost Week without a target point to Settings', async ({ page }, testInfo) => {
    await onboard(page);
    await expect(page.getByTestId('meter')).toHaveCount(0);
    await checkScreen(page, testInfo, 'states', '2-no-target-today');
    await openTab(page, 'Ghost Week');
    await expect(page.getByTestId('empty-state')).toContainText('No target yet');
    await checkScreen(page, testInfo, 'states', '3-no-target-week');
    await page.getByRole('button', { name: 'Choose a target' }).click();
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  });

  test('meals can be logged without a target', async ({ page }) => {
    await onboard(page);
    await page.getByRole('button', { name: 'Add by hand' }).click();
    await page.getByLabel('Food', { exact: true }).selectOption({ label: 'Tofu, raw, regular' });
    await page.getByLabel('Amount (g)').fill('100');
    await page.getByRole('button', { name: 'Add food' }).click();
    await page.getByRole('button', { name: 'Log this meal' }).click();
    await expect(page.getByRole('region', { name: 'Logged today' })).toContainText('Tofu');
  });

  test('without IndexedDB the app still works and warns that logs are not saved', async ({
    page,
  }, testInfo) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
    });
    await onboard(page, { target: '100 g' });
    await expect(page.getByTestId('memory-banner')).toHaveText("Private mode: logs won't be saved");
    await checkScreen(page, testInfo, 'states', '4-private-mode');
  });

  test('Boo appears on every primary screen', async ({ page }) => {
    await onboard(page, { cadence: 'Weekly injection', weekday: 'Friday', target: '120 g' });
    for (const tab of ['Today', 'Ghost Week', 'Settings'] as const) {
      await openTab(page, tab);
      await expect(page.getByTestId('boo-says')).toBeVisible();
    }
  });
});
