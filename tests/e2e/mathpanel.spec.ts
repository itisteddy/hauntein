import type { Page } from '@playwright/test';
import { checkScreen, expect, test } from './support';

const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test.describe('show the math (R-J), Demo Mode only', () => {
  test('the explainer prints the arithmetic and the total matches Today after logging', async ({
    page,
    guard,
  }, testInfo) => {
    // Any call to /api/* would fail the test: Demo Mode must not make one.
    const blocked: string[] = [];
    await page.route('**/api/**', (route) => {
      blocked.push(route.request().url());
      return route.abort();
    });

    await page.goto('/?demo=1');
    await page.getByRole('button', { name: 'Sample: Chicken and lentils' }).click();
    await expect(page.getByTestId('draft-item')).toHaveCount(2);
    await expect(page.getByTestId('fdc-chip')).toHaveCount(2);

    const explainer = page.getByTestId('trust-explainer');
    await explainer.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(explainer).toHaveJSProperty('open', true);
    await expect(explainer).toContainText('USDA FoodData Central');

    const rows = page.getByTestId('math-row');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toHaveText(/^.+: \d+(–\d+)? g × [\d.]+ g per 100 g = \d+(–\d+)? g$/);
    await expect(rows.nth(1)).toHaveText(/ × .* = /);
    const total = page.getByTestId('math-total');
    await expect(total).toHaveText(/^Meal total: \d+(–\d+)? g$/);
    await expect(page.getByTestId('math-low')).toHaveText(
      /^The low end, \d+ g, is what counts toward your target\.$/,
    );

    // Same number as the existing meal total on this screen.
    const shown = (await total.innerText()).replace('Meal total: ', '');
    await expect(page.getByTestId('meal-total')).toHaveText(`${shown} protein`);

    expect(await noOverflow(page)).toBe(true);
    await checkScreen(page, testInfo, 'mathpanel', '1-review');

    const [, lo, hi = lo] = shown.match(/^(\d+)(?:–(\d+))? g$/)!;
    await page.getByRole('button', { name: 'Log this meal' }).click();
    await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
    // Today reports the logged meal's gain with the same low and high.
    await expect(page.getByTestId('reaction-line')).toHaveText(
      `Counted the low end: +${lo} g. Could be up to +${hi} g.`,
    );
    await expect(page.getByTestId('eaten')).toBeVisible();
    expect(guard.apiRequests).toEqual([]);
    expect(blocked).toEqual([]);
  });
});
