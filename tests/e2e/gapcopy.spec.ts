import { checkScreen, expect, onboard, openTab, test } from './support';

const ZERO_START = /(^|[^\d.])0–/;

test.describe('gap wording', () => {
  test('Haunting says "About N g to go" and never starts a range at 0', async ({
    page,
  }, testInfo) => {
    await onboard(page, { target: '100 g' });
    await expect(page.getByTestId('state-label')).toHaveText('Haunting');
    await expect(page.getByTestId('to-go')).toHaveText('About 100 g to go');
    await expect(page.getByTestId('sugg-gap')).toHaveText('About 100 g to go');
    expect(await page.locator('main, body').first().innerText()).not.toMatch(ZERO_START);
    await checkScreen(page, testInfo, 'gap', '1-haunting');
  });

  test('Lingering says the target is inside the range', async ({ page }, testInfo) => {
    await page.goto('/?demo=1');
    await expect(page.getByTestId('state-label')).toHaveText('Lingering');
    await expect(page.getByTestId('to-go')).toHaveText('Your target is inside the range');
    await expect(page.getByTestId('gap-detail')).toContainText(
      /The low estimate is \d+ g short, the high estimate is already past it\. Tighten a portion or add a small protein to banish the ghost\./,
    );
    await expect(page.getByTestId('sugg-gap')).toHaveText('Your target is inside the range');
    expect(await page.locator('body').innerText()).not.toMatch(ZERO_START);
    await checkScreen(page, testInfo, 'gap', '2-lingering');
  });

  test('Banished shows no gap', async ({ page }) => {
    await page.goto('/?demo=1');
    await openTab(page, 'Settings');
    await page.getByRole('radio', { name: 'Custom grams' }).check();
    await page.getByLabel('Custom target (g per day)').fill('60');
    await page.getByRole('button', { name: 'Save target' }).click();
    await openTab(page, 'Today');
    await page.getByTestId('suggestion').getByRole('button', { name: 'Add this to today' }).click();
    await expect(page.getByTestId('state-label')).toHaveText('Banished');
    await expect(page.getByTestId('to-go')).toHaveCount(0);
    await expect(page.getByTestId('gap-detail')).toHaveCount(0);
    expect(await page.locator('body').innerText()).not.toMatch(/to go/);
  });

  test('Haunting in Demo Mode with a high target uses "About N–M g to go"', async ({ page }) => {
    await page.goto('/?demo=1');
    await openTab(page, 'Settings');
    await page.getByRole('radio', { name: 'Custom grams' }).check();
    await page.getByLabel('Custom target (g per day)').fill('250');
    await page.getByRole('button', { name: 'Save target' }).click();
    await openTab(page, 'Today');
    await expect(page.getByTestId('state-label')).toHaveText('Haunting');
    await expect(page.getByTestId('to-go')).toHaveText(/^About \d+–\d+ g to go$/);
    expect(await page.locator('body').innerText()).not.toMatch(ZERO_START);
  });

  test('Review totals show the same words for the day after this meal', async ({
    page,
  }, testInfo) => {
    await page.goto('/?demo=1');
    await page.getByRole('button', { name: 'Sample: Chicken and lentils' }).click();
    await expect(page.getByTestId('fdc-chip').first()).toBeVisible();
    const after = page.getByTestId('meal-after');
    await expect(after).toContainText('After this meal:');
    expect(await after.innerText()).not.toMatch(ZERO_START);
    await expect(after).toContainText(/Banished|inside the range|g to go/);
    await checkScreen(page, testInfo, 'gap', '3-review');
  });

  test('About shows worked examples in the same words', async ({ page }, testInfo) => {
    await onboard(page, { target: '100 g' });
    await openTab(page, 'Settings');
    await page.getByRole('button', { name: /about/i }).click();
    const ex = page.getByTestId('about-example');
    await expect(ex).toContainText('About 30–60 g to go');
    await expect(ex).toContainText('Your target is inside the range');
    await expect(ex).toContainText('Banished');
    expect(await ex.innerText()).not.toMatch(ZERO_START);
    await checkScreen(page, testInfo, 'gap', '4-about');
  });
});
