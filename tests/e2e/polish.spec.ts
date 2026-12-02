import { expect, test, checkScreen, openTab, onboard } from './support';
import type { Page } from '@playwright/test';

/** Scroll to the bottom, then report whether the last interactive control in <main> is the topmost thing at its centre. */
async function lastControlIsUncovered(page: Page) {
  return page.evaluate(async () => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const all = [
      ...document.querySelectorAll<HTMLElement>(
        'main a[href], main button, main input:not([type=hidden]), main select, main textarea',
      ),
    ].filter((el) => el.getClientRects().length > 0 && !el.hasAttribute('disabled'));
    const last = all[all.length - 1];
    if (!last) return { ok: false, why: 'no interactive control found' };
    // A control that sits above the viewport (nothing interactive below it) is brought into view first.
    if (last.getBoundingClientRect().bottom < 0) last.scrollIntoView({ block: 'center' });
    const r = last.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const nav = document.querySelector('nav[aria-label="Main"]')!.getBoundingClientRect();
    const main = document.querySelector('main')!;
    const lastBox = main.lastElementChild!.getBoundingClientRect();
    window.scrollTo(0, document.documentElement.scrollHeight);
    const contentClear = main.lastElementChild!.getBoundingClientRect().bottom <= nav.top;
    void lastBox;
    const ok =
      contentClear &&
      !!hit &&
      (hit === last || last.contains(hit) || hit.closest('label')?.contains(last) === true);
    return {
      ok,
      why: `last=${last.tagName} "${(last.getAttribute('aria-label') ?? last.textContent ?? '').trim().slice(0, 30)}" bottom=${Math.round(r.bottom)} navTop=${Math.round(nav.top)} hit=${hit?.tagName}`,
    };
  });
}

test.describe('bottom navigation never hides content', () => {
  test('Today', async ({ page }) => {
    await page.goto('/?demo=1');
    await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
    const r = await lastControlIsUncovered(page);
    expect(r.ok, r.why).toBe(true);
  });

  test('Review', async ({ page }) => {
    await page.goto('/?demo=1');
    await page.getByRole('button', { name: /^Sample: Chicken/ }).click();
    await expect(page.getByRole('button', { name: 'Log this meal' })).toBeVisible();
    const r = await lastControlIsUncovered(page);
    expect(r.ok, r.why).toBe(true);
  });

  test('Ghost Week', async ({ page }) => {
    await page.goto('/?demo=1');
    await openTab(page, 'Ghost Week');
    await expect(page.getByTestId('patterns')).toBeVisible();
    const r = await lastControlIsUncovered(page);
    expect(r.ok, r.why).toBe(true);
  });

  test('Settings and the last line of text clear the bar', async ({ page }) => {
    await page.goto('/?demo=1');
    await openTab(page, 'Settings');
    const r = await lastControlIsUncovered(page);
    expect(r.ok, r.why).toBe(true);
    const gap = await page.evaluate(() => {
      const main = document.querySelector('main')!.getBoundingClientRect();
      const nav = document.querySelector('nav[aria-label="Main"]')!.getBoundingClientRect();
      return (
        nav.top -
        (main.bottom - parseFloat(getComputedStyle(document.querySelector('main')!).paddingBottom))
      );
    });
    expect(gap).toBeGreaterThanOrEqual(0);
  });
});

test.describe('Ghost Week ring', () => {
  test('seven equal arcs, one today marker, state colours from tokens', async ({
    page,
  }, testInfo) => {
    await page.goto('/?demo=1');
    await openTab(page, 'Ghost Week');
    const segs = page.getByTestId('ring-segment');
    await expect(segs).toHaveCount(7);
    const sweeps = await segs.evaluateAll((els) => els.map((e) => e.getAttribute('data-sweep')));
    expect(new Set(sweeps).size).toBe(1);
    const lengths = await segs.evaluateAll((els) =>
      els.map((e) => Math.round((e as unknown as SVGPathElement).getTotalLength() * 10) / 10),
    );
    expect(new Set(lengths).size).toBe(1);
    // Exactly one today arc and one marker; no stray dashes.
    await expect(page.locator('[data-testid="ring-segment"][data-today="true"]')).toHaveCount(1);
    await expect(page.getByTestId('ring-today')).toHaveCount(1);
    const dashed = await segs.evaluateAll(
      (els) => els.filter((e) => getComputedStyle(e).strokeDasharray !== 'none').length,
    );
    expect(dashed).toBe(0);
    // Colours resolve from the tokens.
    const colors = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      const px = (v: string) => {
        const el = document.createElement('i');
        el.style.color = root.getPropertyValue(v);
        document.body.append(el);
        const c = getComputedStyle(el).color;
        el.remove();
        return c;
      };
      const stroke = (s: string) => {
        const el = document.querySelector(`[data-testid="ring-segment"][data-state="${s}"]`);
        return el ? getComputedStyle(el).stroke : null;
      };
      return {
        accent: px('--color-accent'),
        pumpkin: px('--color-pumpkin'),
        banished: stroke('BANISHED'),
        lingering: stroke('LINGERING'),
      };
    });
    if (colors.banished) expect(colors.banished).toBe(colors.accent);
    if (colors.lingering) expect(colors.lingering).toBe(colors.pumpkin);
    // The text equivalent names every day, and the list is still there.
    await expect(page.getByTestId('ring')).toHaveAttribute('aria-label', /Day 1 .*Day 7/);
    await expect(page.getByTestId('week-list').locator('li')).toHaveCount(7);
    await checkScreen(page, testInfo, 'week', '9-ring-redraw');
  });
});

test.describe('head metadata and assets', () => {
  test('favicon, apple-touch-icon, manifest and robots.txt load', async ({ page, request }) => {
    await page.goto('/');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Hauntein/);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0B0A12');
    for (const sel of [
      'link[rel="icon"]',
      'link[rel="apple-touch-icon"]',
      'link[rel="manifest"]',
    ]) {
      const hrefs = await page
        .locator(sel)
        .evaluateAll((els) => els.map((e) => e.getAttribute('href')));
      expect(hrefs.length, sel).toBeGreaterThan(0);
      for (const href of hrefs) {
        expect(href, sel).toBeTruthy();
        expect((await request.get(href!)).status(), href!).toBe(200);
      }
    }
    const manifest = await (await request.get('/manifest.webmanifest')).json();
    expect(manifest.name).toBe('Hauntein');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.length).toBeGreaterThan(0);
    for (const icon of manifest.icons) expect((await request.get(icon.src)).status()).toBe(200);
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toMatch(/User-agent: \*\s+Allow: \//);
    const ico = await request.get('/favicon.ico');
    expect(ico.status()).toBe(200);
    expect(ico.headers()['content-type'] ?? '').toMatch(
      /^image\/(x-icon|vnd\.microsoft\.icon|png)/,
    );
  });
});

test.describe('Boo fog and the Banished payoff', () => {
  test('fog opacity grows with the interval width and the meter has a themed look', async ({
    page,
  }, testInfo) => {
    await onboard(page, { target: '100 g' });
    const fog = page.getByTestId('boo-fog').first();
    await expect(fog).toHaveCSS('opacity', '0');
    await page.goto('/?demo=1');
    await page.getByRole('button', { name: /^Sample: Chicken/ }).click();
    await page.getByRole('button', { name: 'Log this meal' }).click();
    await expect(page.getByTestId('boo').first()).not.toHaveAttribute('data-fog', '0.00');
    const opacity = Number(
      await page
        .getByTestId('boo-fog')
        .first()
        .evaluate((e) => getComputedStyle(e).opacity),
    );
    expect(opacity).toBeGreaterThan(0.2);
    const bar = page.locator('.meter .meter-lo');
    await expect(bar).toBeVisible();
    expect(await bar.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('gradient');
    await checkScreen(page, testInfo, 'today', '6-fog');
  });

  test('Banished shows sparkles with motion and none with reduced motion', async ({ page }) => {
    const bring = async () => {
      await page.goto('/?demo=1');
      await openTab(page, 'Settings');
      await page.getByRole('radio', { name: 'Custom grams' }).check();
      await page.getByLabel('Custom target (g per day)').fill('60');
      await page.getByRole('button', { name: 'Save target' }).click();
      await openTab(page, 'Today');
      await page
        .getByTestId('suggestion')
        .getByRole('button', { name: 'Add this to today' })
        .click();
      await expect(page.getByTestId('state-label')).toHaveText('Banished');
    };
    await bring();
    await expect(page.getByTestId('boo-spark').first()).toBeAttached();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await bring();
    await expect(page.getByTestId('boo-spark')).toHaveCount(0);
    await expect(page.getByTestId('boo-badge')).toHaveText('Banished');
  });
});
