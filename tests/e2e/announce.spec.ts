import { ERROR_CODES, type ErrorCode } from '../../src/services/contracts';
import { errorMessage, errorTitle } from '../../src/services/errors';
import {
  MOCK_FDC,
  MOCK_VISION,
  PLATE,
  checkScreen,
  expect,
  mockApi,
  onboard,
  test,
} from './support';

const noOverflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test.describe('announced errors (mocked API, no real calls)', () => {
  test.beforeEach(async ({ page }) => {
    await onboard(page, { target: '100 g' });
  });

  for (const code of ERROR_CODES) {
    test(`vision ${code}: message is inside role=alert and in the accessibility tree`, async ({
      page,
      guard,
    }, testInfo) => {
      guard.allowApiFailureLogs();
      if (code === 'NETWORK') {
        await page.route('**/api/vision', (r) => r.abort('failed'));
      } else if (code === 'UNAVAILABLE') {
        await page.route('**/api/vision', (r) =>
          r.fulfill({
            status: 200,
            contentType: 'text/html',
            body: '<!doctype html><title>x</title>',
          }),
        );
      } else {
        await mockApi(page, 503, code);
      }
      await page.getByTestId('photo-input').setInputFiles(PLATE);

      const alert = page.getByRole('alert');
      await expect(alert).toHaveCount(1);
      await expect(alert).toContainText(errorMessage(code));
      await expect(alert.getByRole('heading', { name: errorTitle(code) })).toBeVisible();
      expect(await noOverflow(page)).toBe(true);
      await checkScreen(page, testInfo, 'announce', `vision-${code}`);
    });
  }

  for (const code of ERROR_CODES as readonly ErrorCode[]) {
    test(`fdc ${code}: the search failure text is inside role=status`, async ({ page, guard }) => {
      guard.allowApiFailureLogs();
      await page.route('**/api/vision', (r) =>
        r.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(MOCK_VISION),
        }),
      );
      await page.route('**/api/fdc?**', (r) =>
        r.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: { code, message: code } }),
        }),
      );
      await page.getByTestId('photo-input').setInputFiles(PLATE);
      const status = page.getByRole('status').filter({ has: page.getByTestId('no-match') });
      await expect(status).toContainText("USDA food search didn't work just now");
      await expect(status).toContainText('Try the search again in a moment');
      expect(await noOverflow(page)).toBe(true);
    });
  }

  test('a search that finds nothing, and a failed search, announce in the note region', async ({
    page,
    guard,
  }, testInfo) => {
    guard.allowApiFailureLogs();
    await page.route('**/api/vision', (r) =>
      r.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_VISION),
      }),
    );
    await page.route('**/api/fdc?**', (r) =>
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_FDC) }),
    );
    await page.getByTestId('photo-input').setInputFiles(PLATE);
    await expect(page.getByTestId('fdc-chip')).toBeVisible();
    await page.getByRole('button', { name: 'Change match' }).click();

    const note = page.getByTestId('item-note');
    await expect(note).toHaveAttribute('role', 'status');
    await expect(note).toBeEmpty();

    await page.unroute('**/api/fdc?**');
    await page.route('**/api/fdc?**', (r) =>
      r.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: { code: 'FDC_UPSTREAM', message: 'x' } }),
      }),
    );
    await page.getByLabel('Search for another food').fill('lentil soup');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(note).toContainText("The search didn't work just now. Try again in a moment");
    await checkScreen(page, testInfo, 'announce', 'search-note');
  });

  test('empty states never use role=alert and the Review explainer has no "bundled"', async ({
    page,
  }) => {
    const empty = page.getByTestId('empty-state').first();
    await expect(empty).toBeVisible();
    await expect(empty).not.toHaveAttribute('role', 'alert');
    await expect(empty.getByRole('alert')).toHaveCount(0);

    await page.getByRole('button', { name: 'Add by hand' }).first().click();
    const box = page.getByTestId('trust-explainer');
    await box.locator('summary').click();
    await expect(box).toContainText('USDA FoodData Central values');
    await expect(box).not.toContainText(/bundled/i);
  });
});

test('the private-mode banner is a role=alert and axe clean', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
  });
  await onboard(page, { target: '100 g' });
  await expect(
    page.getByRole('alert').filter({ hasText: "isn't letting Hauntein save" }),
  ).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await checkScreen(page, testInfo, 'announce', 'private-mode');
});
