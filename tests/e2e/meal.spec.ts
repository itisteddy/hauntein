import {
  MOCK_FDC,
  MOCK_VISION,
  PLATE,
  checkScreen,
  expect,
  onboard,
  rangeOf,
  test,
} from './support';

test.describe('meal review (demo fixtures)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?demo=1');
    await page.getByTestId('photo-input').setInputFiles(PLATE);
    await expect(page.getByTestId('draft-item')).toHaveCount(3);
    await expect(page.getByTestId('fdc-chip')).toHaveCount(3);
  });

  test('shows ranges, confidence and an FDC chip with a source link', async ({
    page,
  }, testInfo) => {
    const first = page.getByTestId('draft-item').first();
    await expect(first.getByTestId('confidence')).toContainText(
      "Boo's read of this one: fairly clear",
    );
    expect(await rangeOf(first.getByTestId('portion'))).toEqual([120, 220]);
    await expect(first.getByTestId('fdc-chip')).toContainText('Greek yogurt');
    const link = first.getByRole('link', { name: /USDA source record/ });
    await expect(link).toHaveAttribute('href', /fdc\.nal\.usda\.gov\/food-details\/170894/);
    await expect(link).toHaveAttribute('rel', /noopener/);
    await checkScreen(page, testInfo, 'meal', '1-review');
  });

  test('S / M / L tightening stays inside the first range and narrows it', async ({
    page,
  }, testInfo) => {
    const first = page.getByTestId('draft-item').first();
    const [lo0, hi0] = await rangeOf(first.getByTestId('portion'));
    const [tlo0, thi0] = await rangeOf(page.getByTestId('meal-total'));
    for (const size of ['Small', 'Medium', 'Large']) {
      await first.getByRole('radio', { name: size, exact: true }).check();
      const [lo, hi] = await rangeOf(first.getByTestId('portion'));
      expect(lo).toBeGreaterThanOrEqual(lo0);
      expect(hi).toBeLessThanOrEqual(hi0);
      expect(hi - lo).toBeLessThan(hi0 - lo0);
    }
    await first.getByRole('radio', { name: 'Small', exact: true }).check();
    const [, thi1] = await rangeOf(page.getByTestId('meal-total'));
    expect(thi1).toBeLessThan(thi0);
    expect(tlo0).toBeGreaterThan(0);
    await checkScreen(page, testInfo, 'meal', '2-tightened');
    await first.getByRole('radio', { name: 'Not sure' }).check();
    expect(await rangeOf(first.getByTestId('portion'))).toEqual([lo0, hi0]);
  });

  test('a weighed amount replaces the range, even outside the first guess', async ({
    page,
  }, testInfo) => {
    const first = page.getByTestId('draft-item').first();
    await first.getByRole('radio', { name: 'Weighed' }).check();
    const grams = first.getByLabel(/Weighed amount \(g\)/);
    await grams.fill('300');
    await expect(first.getByTestId('portion')).toHaveText('300 g');
    // Greek yogurt at 300 g with 10.19 g per 100 g.
    await expect(first.getByTestId('item-protein')).toContainText('31 g');
    await checkScreen(page, testInfo, 'meal', '3-weighed');
  });

  test('swap the FDC match for another of up to five alternatives', async ({ page }, testInfo) => {
    const first = page.getByTestId('draft-item').first();
    const before = await first.getByTestId('fdc-chip').innerText();
    await first.getByRole('button', { name: 'Change match' }).click();
    const options = first.getByRole('radio', { name: /Greek yogurt/ });
    expect(await options.count()).toBeGreaterThan(1);
    expect(await options.count()).toBeLessThanOrEqual(5);
    await checkScreen(page, testInfo, 'meal', '4-swap-open');
    await options.nth(1).check();
    await expect(first.getByTestId('fdc-chip')).not.toHaveText(before);
    await expect(first.getByTestId('fdc-chip')).toContainText('whole milk');
    // The swapped-in curated entry now carries its own USDA id and source link.
    await expect(first.getByRole('link', { name: /USDA source record/ })).toHaveAttribute(
      'href',
      /fdc\.nal\.usda\.gov\/food-details\/2259794/,
    );
  });

  test('search for another food by name', async ({ page }) => {
    const first = page.getByTestId('draft-item').first();
    await first.getByRole('button', { name: 'Change match' }).click();
    await first.getByLabel('Search for another food').fill('lentils');
    await first.getByRole('button', { name: 'Search' }).click();
    await expect(first.getByTestId('fdc-chip')).toContainText('Lentils');
    await first.getByLabel('Search for another food').fill('zzzz');
    await first.getByRole('button', { name: 'Search' }).click();
    await expect(first.getByText('No USDA records matched "zzzz".')).toBeVisible();
    await expect(first.getByTestId('fdc-chip')).toContainText('Lentils'); // kept
  });

  test('rename, remove and add a food by hand, then log the meal', async ({ page }, testInfo) => {
    const items = page.getByTestId('draft-item');
    await items.first().getByLabel('Food name').fill('Plain yogurt');
    await expect(items.first().getByLabel('Food name')).toHaveValue('Plain yogurt');

    await page.getByRole('button', { name: 'Remove Canned tuna' }).click();
    await expect(items).toHaveCount(2);

    await page.getByLabel('Food', { exact: true }).selectOption({ label: 'Tofu, raw, regular' });
    await page.getByLabel('Amount (g)').fill('150');
    await page.getByRole('button', { name: 'Add food' }).click();
    await expect(items).toHaveCount(3);
    await expect(items.nth(2).getByTestId('portion')).toHaveText('150 g');
    await expect(items.nth(2).getByTestId('fdc-chip')).toContainText('Tofu');
    await checkScreen(page, testInfo, 'meal', '5-edited');

    await page.getByRole('button', { name: 'Log this meal' }).click();
    await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
    const logged = page.getByRole('region', { name: 'Logged today' });
    await expect(logged).toContainText('Plain yogurt, Hard-boiled egg, Tofu, raw, regular');
    await expect(page.getByTestId('eaten')).not.toContainText('Eaten so far: 0 g');
    await checkScreen(page, testInfo, 'meal', '6-logged-today');
  });

  test('an invalid hand-added amount is refused', async ({ page }) => {
    await page.getByLabel('Amount (g)').fill('-5');
    await expect(page.getByRole('button', { name: 'Add food' })).toBeDisabled();
    await expect(page.getByText('Enter grams between 1 and 3000.')).toBeVisible();
  });

  test('removing every food leaves nothing to log', async ({ page }) => {
    for (const name of ['Greek yogurt', 'Hard-boiled egg', 'Canned tuna']) {
      await page.getByRole('button', { name: `Remove ${name}` }).click();
    }
    await expect(page.getByRole('button', { name: 'Log this meal' })).toBeDisabled();
    await expect(page.getByText('Add a food by hand to get started.')).toBeVisible();
  });
});

test.describe('meal photo with live (mocked) services', () => {
  test('vision and FDC responses fill the review and show the free-tier notice', async ({
    page,
    guard,
  }, testInfo) => {
    await onboard(page, { target: '100 g' });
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

    await expect(page.getByTestId('draft-item')).toHaveCount(1);
    await expect(page.getByTestId('free-tier-notice')).toContainText(
      'may be used by the model provider',
    );
    await expect(page.getByTestId('fdc-chip')).toContainText('Yogurt, Greek, plain, nonfat');
    expect(guard.apiRequests.some((u) => u.includes('/api/vision'))).toBe(true);
    expect(guard.apiRequests.some((u) => u.includes('/api/fdc?q=Greek'))).toBe(true);
    await checkScreen(page, testInfo, 'meal', '7-live-review');

    await page.getByRole('radio', { name: 'Medium', exact: true }).check();
    await page.getByRole('button', { name: 'Log this meal' }).click();
    await expect(page.getByRole('region', { name: 'Logged today' })).toContainText('Greek yogurt');
  });
});
