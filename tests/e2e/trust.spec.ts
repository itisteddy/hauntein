import { checkScreen, expect, onboard, test } from './support';

const noOverflow = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

test.describe('trust explainer on meal review (demo and manual, no API calls)', () => {
  test('demo review: collapsed, opens by keyboard and tap, says what it should, axe clean', async ({
    page,
    guard,
  }, testInfo) => {
    await page.goto('/?demo=1');
    await page
      .getByRole('button', { name: /^Sample: / })
      .first()
      .click();
    const box = page.getByTestId('trust-explainer');
    await expect(box).toBeVisible();
    // The explainer comes before the Log button in DOM order and on screen.
    const order = await page.evaluate(() => {
      const ex = document.querySelector('[data-testid="trust-explainer"]')!;
      const btn = [...document.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === 'Log this meal',
      )!;
      const hand = [...document.querySelectorAll('h2')].find(
        (h) => h.textContent?.trim() === 'Add a food by hand',
      )!;
      const before = (a: Element, b: Element) =>
        !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return { beforeLog: before(ex, btn), beforeHand: before(ex, hand) };
    });
    expect(order).toEqual({ beforeLog: true, beforeHand: true });
    await expect(box).not.toHaveAttribute('open', '');
    const summary = box.getByText('How this range is made');
    await expect(summary).toBeVisible();

    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(box).toHaveAttribute('open', '');
    await page.keyboard.press('Space');
    await expect(box).not.toHaveAttribute('open', '');
    await page.keyboard.press('Space');
    await expect(box).toHaveAttribute('open', '');

    await expect(box).toContainText('named the food');
    await expect(box).toContainText('portion range');
    await expect(box).toContainText('USDA FoodData Central values');
    await expect(box).toContainText('curated foods are checked');
    await expect(box).toContainText('never supplies protein');
    await expect(box).not.toContainText(/bundled/i);
    await expect(box).toContainText('range is always shown');
    await expect(box).toContainText('low end');
    await expect(box).not.toContainText('%');
    expect(await noOverflow(page)).toBe(false);
    await checkScreen(page, testInfo, 'trust', '1-demo-open');

    await summary.click();
    await expect(box).not.toHaveAttribute('open', '');
    await summary.click();
    await expect(box).toHaveAttribute('open', '');
    expect(guard.apiRequests).toEqual([]);
  });

  test('manual review: wording does not claim a photo was read', async ({
    page,
    guard,
  }, testInfo) => {
    await onboard(page, { target: '100 g' });
    await page.getByRole('button', { name: 'Add by hand' }).click();
    const box = page.getByTestId('trust-explainer');
    await expect(box).not.toHaveAttribute('open', '');
    await box.getByText('How this range is made').click();
    await expect(box).toContainText('No photo was read');
    await expect(box).toContainText('low end');
    expect(await noOverflow(page)).toBe(false);
    await checkScreen(page, testInfo, 'trust', '2-manual-open');
    expect(guard.apiRequests).toEqual([]);
  });
});
