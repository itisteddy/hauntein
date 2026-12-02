import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

export { expect };
export const PLATE = join(process.cwd(), 'tests', 'e2e', 'fixtures', 'plate.png');

interface Guard {
  /** Call in tests that deliberately make /api/* fail: Chromium logs those responses as console errors. */
  allowApiFailureLogs(): void;
  /** Every request URL the page made to /api/*. */
  apiRequests: string[];
}

/**
 * Every test fails on a console error or an uncaught page error. The only allowance is the browser's own
 * "Failed to load resource" line for an /api/ URL, and only after a test opts in with allowApiFailureLogs().
 */
export const test = base.extend<{ guard: Guard }>({
  guard: [
    async ({ page }, use) => {
      const problems: string[] = [];
      const apiRequests: string[] = [];
      let allowApi = false;
      page.on('console', (msg) => {
        if (msg.type() !== 'error') return;
        const isApiLoadFailure =
          /Failed to load resource/.test(msg.text()) && /\/api\//.test(msg.location().url);
        if (allowApi && isApiLoadFailure) return;
        problems.push(`console.error: ${msg.text()} (${msg.location().url})`);
      });
      page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));
      page.on('request', (req) => {
        if (new URL(req.url()).pathname.startsWith('/api/')) apiRequests.push(req.url());
      });
      await use({ allowApiFailureLogs: () => (allowApi = true), apiRequests });
      expect(problems, 'console errors and page errors').toEqual([]);
    },
    { auto: true },
  ],
});

/**
 * Run axe (WCAG 2.0/2.1/2.2 A and AA rules) and fail on any serious or critical violation,
 * then save a full-page screenshot to test-results/screenshots/<project>/<flow>-<step>.png.
 */
export async function checkScreen(page: Page, testInfo: TestInfo, flow: string, step: string) {
  await page.waitForLoadState('networkidle');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(
    bad.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
    `axe violations on ${flow}-${step}`,
  ).toEqual([]);

  const dir = join(process.cwd(), 'test-results', 'screenshots', testInfo.project.name);
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${flow}-${step}.png`);
  await page.screenshot({ path, fullPage: true });
  await testInfo.attach(`${flow}-${step}`, { path, contentType: 'image/png' });
}

export interface OnboardingOptions {
  cadence?: 'Weekly injection' | 'Daily' | 'Prefer not to say';
  weekday?: string;
  /** Preset label such as "100 g". Omit to skip the target. */
  target?: string;
  excluded?: string[];
}

/** Click through onboarding by the UI. Ends on the Today screen. */
export async function onboard(page: Page, o: OnboardingOptions = {}) {
  await page.goto('/');
  await page.getByRole('button', { name: 'I understand' }).click();
  if (o.cadence) {
    await page.getByRole('radio', { name: o.cadence }).check();
    await page.getByRole('button', { name: 'Continue' }).click();
    if (o.cadence === 'Weekly injection') {
      if (o.weekday)
        await page
          .getByLabel('Weekday of your weekly injection')
          .selectOption({ label: o.weekday });
      await page.getByRole('button', { name: 'Continue' }).click();
    }
  } else {
    await page.getByRole('button', { name: 'Skip for now' }).click();
  }
  if (o.target) {
    await page.getByRole('radio', { name: o.target, exact: true }).check();
    await page.getByRole('button', { name: 'Continue' }).click();
  } else {
    await page.getByRole('button', { name: 'Skip for now' }).click();
  }
  for (const e of o.excluded ?? []) await page.getByRole('checkbox', { name: e }).check();
  await page.getByRole('button', { name: 'Finish setup' }).click();
  await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
}

export async function openTab(page: Page, name: 'Today' | 'Ghost Week' | 'Settings') {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(name);
}

/** The accessible-ish name of the focused element. */
export async function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return '';
    const labelled = (el as HTMLInputElement).labels?.[0]?.innerText;
    return (el.getAttribute('aria-label') ?? labelled ?? el.innerText ?? '').trim();
  });
}

/** Press Tab until the focused element's name matches. Fails if it is not reached within `max` presses. */
export async function tabTo(page: Page, name: RegExp, max = 40) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    if (name.test(await focusedName(page))) return;
  }
  throw new Error(`Keyboard focus never reached ${name}`);
}

export async function numberOf(loc: Locator): Promise<number> {
  const m = /(\d+)(?:–(\d+))?\s*g/.exec((await loc.innerText()) ?? '');
  if (!m) throw new Error('No gram amount in text');
  return Number(m[2] ?? m[1]);
}

/** Mock /api/* to return the same JSON error body for every call. */
export async function mockApi(page: Page, status: number, code: string, extra: object = {}) {
  await page.route('**/api/**', (route) =>
    route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code, message: code, ...extra } }),
    }),
  );
}

/** [lo, hi] from text such as "120–220 g" or "150 g". */
export async function rangeOf(loc: Locator): Promise<[number, number]> {
  const m = /(\d+(?:\.\d+)?)(?:–(\d+(?:\.\d+)?))?\s*g/.exec(await loc.innerText());
  if (!m) throw new Error(`No gram range in "${await loc.innerText()}"`);
  return [Number(m[1]), Number(m[2] ?? m[1])];
}

/** Test-only /api/vision body (mocked; not a recorded response). */
export const MOCK_VISION = {
  items: [{ label: 'Greek yogurt', portionG: { lo: 120, hi: 220 }, confidence: 0.8 }],
};

/** Test-only /api/fdc body (mocked; values are not verified). */
export const MOCK_FDC = {
  matches: [
    {
      fdcId: 170903,
      description: 'Yogurt, Greek, plain, nonfat',
      dataType: 'SR Legacy',
      proteinPer100g: 10.19,
    },
    {
      fdcId: 171304,
      description: 'Yogurt, Greek, plain, whole milk',
      dataType: 'SR Legacy',
      proteinPer100g: 9,
    },
  ],
};
