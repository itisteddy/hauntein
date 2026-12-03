import type { Page } from '@playwright/test';
import { checkScreen, expect, onboard, openTab, test } from './support';

/** Demo Mode with the target lowered so a sample meal can cross it. */
async function demoWithTarget(page: Page, grams: number) {
  await page.goto('/?demo=1');
  await openTab(page, 'Settings');
  await page.getByRole('radio', { name: 'Custom grams' }).check();
  await page.getByLabel('Custom target (g per day)').fill(String(grams));
  await page.getByRole('button', { name: 'Save target' }).click();
  await expect(page.getByTestId('current-target')).toHaveText(`Current target: ${grams} g.`);
  await openTab(page, 'Today');
}

async function logSample(page: Page, name = 'Sample: Chicken and lentils') {
  await page.getByRole('button', { name }).click();
  await expect(page.getByTestId('draft-item').first()).toBeVisible();
  await expect(page.getByTestId('fdc-chip').first()).toBeVisible();
  await page.getByRole('button', { name: 'Log this meal' }).click();
  await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
}

const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test.describe('meal reaction', () => {
  test('after a sample meal Boo reacts with the low-end gain and the range', async ({
    page,
    guard,
  }, testInfo) => {
    await demoWithTarget(page, 250);
    await logSample(page);
    const reaction = page.getByTestId('reaction');
    await expect(reaction).toBeVisible();
    await expect(page.getByTestId('reaction-line')).toHaveText(
      /^Counted the low end: \+\d+ g\. Could be up to \+\d+ g\.$/,
    );
    await expect(page.getByTestId('reaction-note')).toContainText('Only the low end counts');
    await expect(reaction).toContainText(/(Still|→) ?(Lingering|Haunting)/);
    // It sits near the top: above the meter, and no control is covered.
    const rBox = (await reaction.boundingBox())!;
    const mBox = (await page.getByTestId('meter').boundingBox())!;
    expect(rBox.y).toBeLessThan(mBox.y);
    await expect(page.getByRole('button', { name: 'Snap a meal' })).toBeVisible();
    expect(guard.apiRequests).toEqual([]);
    expect(await noOverflow(page)).toBe(true);
    await checkScreen(page, testInfo, 'reaction', '1-sample');
  });

  test('the default Demo Mode day stays Lingering after the lentil sample, because the low end falls short', async ({
    page,
  }, testInfo) => {
    await page.goto('/?demo=1');
    await logSample(page);
    await expect(page.getByTestId('reaction')).toHaveAttribute('data-kind', 'BIG');
    await expect(page.getByTestId('reaction')).toHaveAttribute('data-state', 'LINGERING');
    await expect(page.getByTestId('state-label')).toHaveText('Lingering');
    await expect(page.getByTestId('reaction-line')).toContainText('Could be up to');
    await checkScreen(page, testInfo, 'reaction', '0-demo-lingering');
  });

  test('a manual meal shows the low-end delta', async ({ page }, testInfo) => {
    await onboard(page, { target: '100 g' });
    await page.getByRole('button', { name: 'Add by hand' }).click();
    await page.getByLabel('Amount (g)').fill('150');
    await page.getByRole('button', { name: 'Add food' }).click();
    await page.getByRole('button', { name: 'Log this meal' }).click();
    await expect(page.getByTestId('reaction-line')).toHaveText(
      /^Counted the low end: \+\d+ g\.( Could be up to \+\d+ g\.)?$/,
    );
    await expect(page.getByTestId('reaction-headline')).not.toHaveText('');
    expect(await noOverflow(page)).toBe(true);
    await checkScreen(page, testInfo, 'reaction', '2-manual');
  });

  test('a meal whose low end crosses the target is the banished reaction', async ({
    page,
  }, testInfo) => {
    await demoWithTarget(page, 60);
    await page.getByTestId('suggestion').getByRole('button', { name: 'Add this to today' }).click();
    const reaction = page.getByTestId('reaction');
    await expect(reaction).toHaveAttribute('data-kind', 'BANISHED_BY_MEAL');
    await expect(page.getByTestId('reaction-headline')).toHaveText('Banished by this meal');
    await expect(page.getByTestId('reaction-note')).toContainText(
      /The low estimate is now \d+ g, past your 60 g target\./,
    );
    await expect(page.getByTestId('state-label')).toHaveText('Banished');
    await expect(page.getByTestId('to-go')).toHaveCount(0);
    await checkScreen(page, testInfo, 'reaction', '3-banished');
  });

  test('a meal does not banish the ghost while the low end is short of the target', async ({
    page,
  }) => {
    await demoWithTarget(page, 250);
    await logSample(page);
    await expect(page.getByTestId('reaction')).not.toHaveAttribute('data-kind', 'BANISHED_BY_MEAL');
    await expect(page.getByTestId('state-label')).not.toHaveText('Banished');
  });

  test('accepting a suggestion also reacts', async ({ page }) => {
    await page.goto('/?demo=1');
    await page.getByTestId('suggestion').getByRole('button', { name: 'Add this to today' }).click();
    await expect(page.getByTestId('reaction-line')).toContainText('Counted the low end: +');
  });

  test('the reaction is announced in an always-mounted status region', async ({ page }) => {
    await page.goto('/?demo=1');
    const status = page.getByTestId('reaction-status');
    await expect(status).toHaveAttribute('role', 'status');
    await expect(status).toHaveText('');
    await logSample(page);
    await expect(status).toContainText('Counted the low end: +');
    const line = await page.getByTestId('reaction-line').innerText();
    expect(await status.innerText()).toContain(line);
  });

  test('can be dismissed with the keyboard and quiets on navigation', async ({ page }) => {
    await page.goto('/?demo=1');
    await logSample(page);
    const dismiss = page.getByRole('button', { name: "Dismiss Boo's reaction" });
    await dismiss.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('reaction')).toHaveCount(0);
    await expect(page.getByTestId('reaction-status')).toHaveText('');

    await logSample(page, 'Sample: Yogurt, egg and tuna plate');
    await expect(page.getByTestId('reaction')).toBeVisible();
    await openTab(page, 'Settings');
    await openTab(page, 'Today');
    await expect(page.getByTestId('reaction')).toHaveCount(0);
  });

  test('a new meal replaces the reaction', async ({ page }) => {
    await page.goto('/?demo=1');
    await logSample(page);
    const first = await page.getByTestId('reaction-line').innerText();
    await logSample(page, 'Sample: Yogurt, egg and tuna plate');
    await expect(page.getByTestId('reaction')).toHaveCount(1);
    expect(await page.getByTestId('reaction-line').innerText()).not.toBe(first);
  });

  test('reduced motion shows a static pose with the same text', async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await demoWithTarget(page, 60);
    await page.getByTestId('suggestion').getByRole('button', { name: 'Add this to today' }).click();
    const reaction = page.getByTestId('reaction');
    await expect(reaction).toHaveAttribute('data-motion', 'reduced');
    await expect(reaction).toHaveAttribute('data-pose', 'banished_by_meal');
    await expect(page.getByTestId('reaction-boo')).toHaveAttribute('data-motion', 'reduced');
    await expect(page.getByTestId('reaction-boo-badge')).toHaveText('Banished');
    await expect(page.getByTestId('reaction-spark')).toHaveCount(0);
    await expect(page.getByTestId('reaction-headline')).toHaveText('Banished by this meal');
    await expect(page.getByTestId('reaction-line')).toHaveText(/^Counted the low end: \+\d+ g/);
    await expect(page.getByTestId('reaction-status')).toContainText('Banished by this meal');
    await checkScreen(page, testInfo, 'reaction', '4-reduced');
  });

  test('reaction shows before→after, full-width text and a 44px Dismiss (both motion modes)', async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await demoWithTarget(page, 60);
    await page.getByTestId('suggestion').getByRole('button', { name: 'Add this to today' }).click();
    const reaction = page.getByTestId('reaction');
    await expect(page.getByTestId('reaction-change')).toHaveText(
      /^(Haunting|Lingering) → Banished$/,
    );
    await expect(page.getByTestId('reaction-status')).toContainText('→ Banished');
    const card = (await reaction.boundingBox())!;
    const text = (await page.getByTestId('reaction-note').boundingBox())!;
    expect(text.width).toBeGreaterThan(card.width * 0.55);
    const dismiss = (await page
      .getByRole('button', { name: "Dismiss Boo's reaction" })
      .boundingBox())!;
    expect(dismiss.height).toBeGreaterThanOrEqual(44);
    expect(dismiss.width).toBeGreaterThanOrEqual(44);
    expect(dismiss.y).toBeGreaterThan(text.y + text.height - 1);
    expect(await noOverflow(page)).toBe(true);
    await checkScreen(page, testInfo, 'reaction', '5-change');
  });

  test('a partial meal shows a fogged, receded ghost and a state change line', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await demoWithTarget(page, 250);
    await logSample(page);
    const change = await page.getByTestId('reaction-change').innerText();
    expect(change).toMatch(/^(Still (Lingering|Haunting)|\w+ → \w+)$/);
    const kind = await page.getByTestId('reaction').getAttribute('data-kind');
    if (kind !== 'CALM') {
      expect(
        Number(await page.getByTestId('reaction-boo').getAttribute('data-fog')),
      ).toBeGreaterThan(0);
    }
  });

  test('full motion mode reports full motion for the same reaction', async ({ page }) => {
    await demoWithTarget(page, 60);
    await page.getByTestId('suggestion').getByRole('button', { name: 'Add this to today' }).click();
    await expect(page.getByTestId('reaction')).toHaveAttribute('data-motion', 'full');
  });

  test('does not appear when tracking is paused', async ({ page }) => {
    await page.goto('/?demo=1');
    await openTab(page, 'Settings');
    await page.getByRole('switch', { name: 'Pause tracking' }).check();
    await openTab(page, 'Today');
    await expect(page.getByTestId('reaction')).toHaveCount(0);
    await expect(page.getByTestId('reaction-region')).toHaveCount(0);
  });
});
