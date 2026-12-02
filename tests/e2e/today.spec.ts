import { checkScreen, expect, onboard, openTab, test } from './support';

test.describe('today: ghost meter and suggestions', () => {
  test('meter, gap and a suggestion card; accepting logs a meal and moves the ghost', async ({
    page,
  }, testInfo) => {
    await page.goto('/?demo=1');
    await expect(page.getByTestId('state-label')).toHaveText('Haunting');
    await expect(page.getByTestId('to-go')).toHaveText('100 g to go');
    await expect(page.getByTestId('boo').first()).toHaveAttribute('data-state', 'HAUNTING');
    const card = page.getByTestId('suggestion');
    await expect(card).toBeVisible();
    await checkScreen(page, testInfo, 'today', '1-haunting');

    const covers = /Even the low estimate covers/.test(await card.innerText());
    await card.getByRole('button', { name: 'Add this to today' }).click();
    await expect(page.getByRole('region', { name: 'Logged today' })).toBeVisible();
    if (covers) {
      await expect(page.getByTestId('state-label')).toHaveText('Banished');
      await expect(page.getByTestId('to-go')).toHaveCount(0);
      await expect(page.getByTestId('suggestion')).toHaveCount(0);
    } else {
      await expect(page.getByTestId('state-label')).not.toHaveText('Banished');
    }
    await checkScreen(page, testInfo, 'today', '2-after-accept');
  });

  test('Banished with a lower target, with the banish animation', async ({ page }, testInfo) => {
    await page.goto('/?demo=1');
    await openTab(page, 'Settings');
    await page.getByRole('radio', { name: 'Custom grams' }).check();
    await page.getByLabel('Custom target (g per day)').fill('40');
    await page.getByRole('button', { name: 'Save target' }).click();
    await expect(page.getByTestId('current-target')).toHaveText('Current target: 40 g.');
    await openTab(page, 'Today');
    await page.getByTestId('suggestion').getByRole('button', { name: 'Add this to today' }).click();
    await expect(page.getByTestId('state-label')).toHaveText('Banished');
    await expect(page.getByTestId('boo').first()).toHaveAttribute('data-state', 'BANISHED');
    await expect(page.getByTestId('boo').first()).toHaveAttribute('data-motion', 'full');
    await expect(page.getByTestId('boo-badge')).toHaveCount(0);
    await expect(
      page.getByText('Banished. Even the low estimate reaches your target.'),
    ).toBeVisible();
    await checkScreen(page, testInfo, 'today', '3-banished');
  });

  test('reduced motion swaps the animation for a static badge', async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?demo=1');
    await openTab(page, 'Settings');
    await page.getByRole('radio', { name: 'Custom grams' }).check();
    await page.getByLabel('Custom target (g per day)').fill('40');
    await page.getByRole('button', { name: 'Save target' }).click();
    await openTab(page, 'Today');
    await page.getByTestId('suggestion').getByRole('button', { name: 'Add this to today' }).click();
    await expect(page.getByTestId('boo').first()).toHaveAttribute('data-motion', 'reduced');
    await expect(page.getByTestId('boo-badge')).toHaveText('Banished');
    await checkScreen(page, testInfo, 'today', '4-banished-reduced-motion');
  });

  test('excluded foods are never suggested', async ({ page }, testInfo) => {
    await onboard(page, { target: '100 g', excluded: ['Dairy', 'Eggs', 'Fish', 'Meat'] });
    const card = page.getByTestId('suggestion');
    await expect(card).toBeVisible();
    await expect(card).not.toContainText(
      /yogurt|cheese|milk|whey|egg|tuna|salmon|sardine|shrimp|cod|chicken|jerky/i,
    );
    await checkScreen(page, testInfo, 'today', '5-exclusions');
  });

  test('a removed meal moves the meter back', async ({ page }) => {
    await page.goto('/?demo=1');
    await page.getByRole('button', { name: /^Sample: Chicken/ }).click();
    await page.getByRole('button', { name: 'Log this meal' }).click();
    await expect(page.getByTestId('to-go')).not.toHaveText('100 g to go');
    await page.getByRole('button', { name: /^Remove meal/ }).click();
    await expect(page.getByTestId('to-go')).toHaveText('100 g to go');
  });
});
