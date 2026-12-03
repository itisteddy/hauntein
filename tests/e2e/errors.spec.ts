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

test.describe('error states (live mode, no keys or failing network)', () => {
  test.beforeEach(async ({ page }) => {
    await onboard(page, { target: '100 g' });
  });

  test('503 NOT_CONFIGURED offers Demo Mode and manual entry, and manual entry works', async ({
    page,
    guard,
  }, testInfo) => {
    guard.allowApiFailureLogs();
    await mockApi(page, 503, 'NOT_CONFIGURED');
    await page.getByTestId('photo-input').setInputFiles(PLATE);

    const err = page.getByTestId('error-state');
    await expect(err).toContainText("The spirits couldn't read this plate");
    await expect(err).toContainText('not set up on this server');
    await expect(err.getByRole('button', { name: 'Try Demo Mode' })).toBeVisible();
    await expect(err.getByRole('button', { name: 'Add by hand' })).toBeVisible();
    await expect(err.getByRole('button', { name: 'Back to Today' })).toBeVisible();
    await expect(err.getByRole('button', { name: 'Try again' })).toHaveCount(0);
    await checkScreen(page, testInfo, 'errors', '1-not-configured');

    await err.getByRole('button', { name: 'Add by hand' }).click();
    await expect(page.getByRole('heading', { name: 'Review this meal', level: 1 })).toBeVisible();
    await expect(page.getByTestId('free-tier-notice')).toHaveCount(0);
    await page.getByLabel('Food', { exact: true }).selectOption({ label: 'Lentils, boiled' });
    await page.getByLabel('Amount (g)').fill('200');
    await page.getByRole('button', { name: 'Add food' }).click();
    await expect(page.getByTestId('portion')).toHaveText('200 g');
    await checkScreen(page, testInfo, 'errors', '2-manual-entry');
    await page.getByRole('button', { name: 'Log this meal' }).click();
    await expect(page.getByRole('region', { name: 'Logged today' })).toContainText(
      'Lentils, boiled',
    );
    await expect(page.getByTestId('eaten')).toContainText('18 g'); // 200 g × 9.02 g per 100 g
  });

  test('"Try Demo Mode" from the error opens Demo Mode', async ({ page, guard }) => {
    guard.allowApiFailureLogs();
    await mockApi(page, 503, 'NOT_CONFIGURED');
    await page.getByTestId('photo-input').setInputFiles(PLATE);
    await page.getByRole('button', { name: 'Try Demo Mode' }).click();
    await expect(page).toHaveURL(/demo=1/);
    await expect(page.getByTestId('demo-badge')).toBeVisible();
  });

  test('network failure shows a themed message with retry, demo and manual options', async ({
    page,
    guard,
  }, testInfo) => {
    guard.allowApiFailureLogs();
    await page.route('**/api/vision', (r) => r.abort('failed'));
    await page.getByTestId('photo-input').setInputFiles(PLATE);
    const err = page.getByTestId('error-state');
    await expect(err).toContainText("can't reach the server");
    await expect(err.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(err.getByRole('button', { name: 'Try Demo Mode' })).toBeVisible();
    await checkScreen(page, testInfo, 'errors', '3-network');

    // Retry succeeds once the network is back.
    await page.unroute('**/api/vision');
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
    await err.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByTestId('draft-item')).toHaveCount(1);
  });

  test('rate limit tells the user how long to wait', async ({ page, guard }, testInfo) => {
    guard.allowApiFailureLogs();
    await mockApi(page, 429, 'RATE_LIMITED', { retryAfter: 120 });
    await page.getByTestId('photo-input').setInputFiles(PLATE);
    await expect(page.getByTestId('error-state')).toContainText('Try again in about 2 min');
    await checkScreen(page, testInfo, 'errors', '4-rate-limited');
  });

  test.describe('photo budget (mocked 429 DAILY_LIMIT / 503 CAP_UNAVAILABLE)', () => {
    test('DAILY_LIMIT: themed, no retry, friendly hint, manual entry works', async ({
      page,
      guard,
    }, testInfo) => {
      guard.allowApiFailureLogs();
      await mockApi(page, 429, 'DAILY_LIMIT', { retryAfter: 5 * 3600 });
      await page.getByTestId('photo-input').setInputFiles(PLATE);
      const err = page.getByTestId('error-state');
      await expect(err).toHaveAttribute('role', 'alert');
      await expect(
        err.getByRole('heading', { name: "Boo's photo allowance is used up" }),
      ).toBeVisible();
      await expect(err).toContainText('Add the meal by hand, or try Demo Mode');
      await expect(err).toContainText('Boo is back with fresh energy in about 5 hours');
      await expect(err).not.toContainText('min');
      await expect(err).not.toContainText("couldn't read this plate");
      const title = (await err.getByRole('heading').innerText()).trim();
      const message = (await err.locator('p').first().innerText()).trim();
      expect(title).not.toBe(message);
      expect(message).not.toContain(title);
      await expect(err.getByRole('button', { name: 'Try Demo Mode' })).toBeVisible();
      await expect(err.getByRole('button', { name: 'Add by hand' })).toBeVisible();
      await expect(err.getByRole('button', { name: 'Back to Today' })).toBeVisible();
      await expect(err.getByRole('button', { name: 'Try again' })).toHaveCount(0);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
      await checkScreen(page, testInfo, 'errors', '6-daily-limit');

      await err.getByRole('button', { name: 'Add by hand' }).click();
      await page.getByLabel('Food', { exact: true }).selectOption({ label: 'Lentils, boiled' });
      await page.getByLabel('Amount (g)').fill('200');
      await page.getByRole('button', { name: 'Add food' }).click();
      await page.getByRole('button', { name: 'Log this meal' }).click();
      await expect(page.getByRole('region', { name: 'Logged today' })).toContainText(
        'Lentils, boiled',
      );
    });

    test('DAILY_LIMIT with a month-long wait says next month', async ({ page, guard }) => {
      guard.allowApiFailureLogs();
      await mockApi(page, 429, 'DAILY_LIMIT', { retryAfter: 20 * 86400 });
      await page.getByTestId('photo-input').setInputFiles(PLATE);
      await expect(page.getByTestId('error-state')).toContainText('fresh energy next month');
    });

    test('DAILY_LIMIT then "Try Demo Mode" opens the demo sample', async ({ page, guard }) => {
      guard.allowApiFailureLogs();
      await mockApi(page, 429, 'DAILY_LIMIT', { retryAfter: 3600 });
      await page.getByTestId('photo-input').setInputFiles(PLATE);
      await page.getByRole('button', { name: 'Try Demo Mode' }).click();
      await expect(page).toHaveURL(/demo=1/);
      await expect(page.getByTestId('demo-badge')).toBeVisible();
    });

    test('CAP_UNAVAILABLE: themed, with fallbacks and Try again', async ({
      page,
      guard,
    }, testInfo) => {
      guard.allowApiFailureLogs();
      await mockApi(page, 503, 'CAP_UNAVAILABLE');
      await page.getByTestId('photo-input').setInputFiles(PLATE);
      const err = page.getByTestId('error-state');
      await expect(err).toContainText('Boo lost count of the photos');
      await expect(err.getByRole('button', { name: 'Try again' })).toBeVisible();
      await expect(err.getByRole('button', { name: 'Try Demo Mode' })).toBeVisible();
      await expect(err.getByRole('button', { name: 'Add by hand' })).toBeVisible();
      await checkScreen(page, testInfo, 'errors', '7-cap-unavailable');
    });
  });

  test('a server that returns a web page instead of JSON is handled', async ({ page }) => {
    await page.route('**/api/vision', (r) =>
      r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>x</title>' }),
    );
    await page.getByTestId('photo-input').setInputFiles(PLATE);
    await expect(page.getByTestId('error-state')).toContainText('not available here');
    await expect(page.getByRole('button', { name: 'Try Demo Mode' })).toBeVisible();
  });

  test('a file that is not an image gets a friendly message', async ({ page }) => {
    await page
      .getByTestId('photo-input')
      .setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    await expect(page.getByTestId('error-state')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add by hand' })).toBeVisible();
  });

  test('no photo found: themed message, manual fallback only', async ({ page, guard }) => {
    guard.allowApiFailureLogs();
    await mockApi(page, 422, 'NO_FOOD');
    await page.getByTestId('photo-input').setInputFiles(PLATE);
    await expect(page.getByTestId('error-state')).toContainText("couldn't find food in this photo");
    await expect(page.getByRole('button', { name: 'Try Demo Mode' })).toHaveCount(0);
  });

  test('FDC lookup failing leaves the food unmatched until a search works', async ({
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
      r.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: { code: 'FDC_UPSTREAM', message: 'x' } }),
      }),
    );
    await page.getByTestId('photo-input').setInputFiles(PLATE);
    await expect(page.getByTestId('no-match')).toContainText("couldn't reach the food records");
    await expect(page.getByRole('button', { name: 'Log this meal' })).toBeDisabled();
    await checkScreen(page, testInfo, 'errors', '5-fdc-down');

    await page.unroute('**/api/fdc?**');
    await page.route('**/api/fdc?**', (r) =>
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_FDC) }),
    );
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByTestId('fdc-chip')).toContainText('Yogurt, Greek');
    await expect(page.getByRole('button', { name: 'Log this meal' })).toBeEnabled();
  });

  test('FDC with no result says so', async ({ page }) => {
    await page.route('**/api/vision', (r) =>
      r.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_VISION),
      }),
    );
    await page.route('**/api/fdc?**', (r) =>
      r.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ matches: [] }),
      }),
    );
    await page.getByTestId('photo-input').setInputFiles(PLATE);
    await expect(page.getByTestId('no-match')).toContainText("couldn't find a record");
    await expect(page.getByRole('button', { name: 'Log this meal' })).toBeDisabled();
  });
});
