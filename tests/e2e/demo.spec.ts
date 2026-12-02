import { PLATE, checkScreen, expect, onboard, openTab, test } from './support';

test.describe('demo mode', () => {
  test('?demo=1 shows the badge, seeded data and makes no /api calls', async ({
    page,
    guard,
  }, testInfo) => {
    await page.goto('/?demo=1');
    await expect(page.getByTestId('demo-badge')).toHaveText('Demo');
    await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
    await expect(page.getByTestId('state-label')).toHaveText('Lingering');
    await checkScreen(page, testInfo, 'demo', '1-today');

    await openTab(page, 'Ghost Week');
    await expect(page.getByTestId('hit-rate')).toHaveCount(7); // 14 seeded days, two per cycle day
    await openTab(page, 'Settings');
    await expect(page.getByTestId('demo-badge')).toBeVisible();
    expect(guard.apiRequests).toEqual([]);
  });

  test('a compact disclaimer banner shows on first demo load, can be dismissed, and does not block', async ({
    page,
  }, testInfo) => {
    await page.goto('/?demo=1');
    const banner = page.getByTestId('demo-disclaimer');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('food logging and education');
    await expect(banner).toContainText('does not give medical or dosing advice');
    await expect(banner).toContainText('care team');
    // The demo stays usable while the banner is up.
    await expect(page.getByTestId('state-label')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Sample: / })).toHaveCount(3);
    await checkScreen(page, testInfo, 'demo', '0-disclaimer-banner');
    await page.getByRole('button', { name: 'Dismiss demo disclaimer' }).click();
    await expect(banner).toHaveCount(0);
    await openTab(page, 'Settings');
    await openTab(page, 'Today');
    await expect(banner).toHaveCount(0);
  });

  test('"Try demo" on the first screen opens Demo Mode', async ({ page, guard }, testInfo) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Try demo' }).click();
    await expect(page).toHaveURL(/demo=1/);
    await expect(page.getByTestId('demo-badge')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
    await expect(page.getByTestId('demo-disclaimer')).toBeVisible();
    await checkScreen(page, testInfo, 'demo', '2-try-demo');
    expect(guard.apiRequests).toEqual([]);
  });

  test('uploading any photo uses the fixture with no network calls', async ({
    page,
    guard,
  }, testInfo) => {
    await page.goto('/?demo=1');
    await page.getByTestId('photo-input').setInputFiles(PLATE);
    await expect(page.getByRole('heading', { name: 'Review this meal', level: 1 })).toBeVisible();
    await expect(page.getByTestId('draft-item')).toHaveCount(3);
    await expect(page.getByTestId('fdc-chip')).toHaveCount(3);
    await expect(page.getByTestId('free-tier-notice')).toHaveCount(0); // nothing was sent anywhere
    await checkScreen(page, testInfo, 'demo', '3-photo-review');

    // A non-image file is also fine in Demo Mode: the fixture is used and nothing is decoded.
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByTestId('photo-input').setInputFiles({
      name: 'anything.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not an image'),
    });
    await expect(page.getByTestId('draft-item')).toHaveCount(3);
    expect(guard.apiRequests).toEqual([]);
  });

  test('the three sample meals open without a photo', async ({ page, guard }, testInfo) => {
    await page.goto('/?demo=1');
    const samples = page.getByRole('button', { name: /^Sample: / });
    await expect(samples).toHaveCount(3);
    await samples.nth(1).click();
    await expect(page.getByTestId('draft-item')).toHaveCount(2);
    await expect(page.getByTestId('fdc-chip').first()).toContainText('Chicken breast');
    await expect(page.getByRole('button', { name: 'Log this meal' })).toBeEnabled();
    await checkScreen(page, testInfo, 'demo', '4-sample-review');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await samples.nth(2).click();
    await expect(page.getByTestId('draft-item')).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Log this meal' })).toBeEnabled();
    expect(guard.apiRequests).toEqual([]);
  });

  test('exiting Demo Mode discards the demo data', async ({ page }, testInfo) => {
    await page.goto('/?demo=1');
    await openTab(page, 'Settings');
    await page.getByRole('link', { name: 'Exit demo' }).click();
    await expect(page).not.toHaveURL(/demo=1/);
    await expect(
      page.getByRole('heading', { name: 'Welcome to Hauntein', level: 1 }),
    ).toBeVisible();
    await checkScreen(page, testInfo, 'demo', '5-after-exit');
  });

  test('demo data does not leak into a normal session', async ({ page }) => {
    await page.goto('/?demo=1');
    await page.getByRole('button', { name: /^Sample: Chicken/ }).click();
    await page.getByRole('button', { name: 'Log this meal' }).click();
    await page.goto('/');
    await onboard(page, { target: '100 g' });
    await expect(page.getByTestId('eaten')).toContainText('Eaten so far: 0 g');
    await expect(page.getByTestId('demo-badge')).toHaveCount(0);
  });
});
