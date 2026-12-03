import { readFileSync } from 'node:fs';
import { expect, onboard, openTab, test } from './support';

/** `vite preview` sends no headers, so enforce the exact CSP from netlify.toml on documents. */
const CSP = /Content-Security-Policy\s*=\s*"([^"]+)"/.exec(
  readFileSync('netlify.toml', 'utf8'),
)![1];

/** The CSP forbids eval. Nothing in our bundle may trip it (it costs a Lighthouse best-practices point). */
for (const entry of ['/', '/?demo=1']) {
  test(`no CSP issues or violations at ${entry}`, async ({ page }) => {
    await page.route('**/*', async (route) => {
      if (route.request().resourceType() !== 'document') return route.continue();
      const res = await route.fetch();
      await route.fulfill({
        response: res,
        headers: { ...res.headers(), 'content-security-policy': CSP },
      });
    });
    const issues: string[] = [];
    const cdp = await page.context().newCDPSession(page);
    cdp.on('Audits.issueAdded', (e) => {
      if (e.issue.code === 'ContentSecurityPolicyIssue')
        issues.push(JSON.stringify(e.issue.details));
    });
    await cdp.send('Audits.enable');
    const consoleCsp: string[] = [];
    page.on('console', (m) => {
      if (/content security policy|unsafe-eval/i.test(m.text())) consoleCsp.push(m.text());
    });
    await page.addInitScript(() => {
      const w = window as unknown as { __csp: string[] };
      w.__csp = [];
      document.addEventListener('securitypolicyviolation', (e) =>
        w.__csp.push(`${e.violatedDirective} ${e.blockedURI}`),
      );
    });

    if (entry === '/') await onboard(page);
    else await page.goto(entry);
    await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
    await openTab(page, 'Ghost Week');
    await openTab(page, 'Settings');
    await page.waitForLoadState('networkidle');

    const events = await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);
    expect(events, 'securitypolicyviolation events').toEqual([]);
    expect(consoleCsp, 'console CSP messages').toEqual([]);
    expect(issues, 'ContentSecurityPolicyIssue entries').toEqual([]);
  });
}
