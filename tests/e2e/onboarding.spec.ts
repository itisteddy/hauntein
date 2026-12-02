import { checkScreen, expect, focusedName, onboard, tabTo, test } from './support';

test.describe('onboarding', () => {
  test('first launch shows the disclaimer and requires acknowledgement', async ({
    page,
  }, testInfo) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Welcome to Hauntein', level: 1 }),
    ).toBeVisible();
    const text = await page.getByTestId('disclaimer').innerText();
    expect(text).toMatch(/food logging and education/);
    expect(text).toMatch(/does not give medical or dosing advice/);
    expect(text).toMatch(/talk to your care team/i);
    // No way past the disclaimer except the button; the later steps are not reachable.
    await expect(page.getByRole('radio')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Try demo' })).toBeVisible();
    await expect(page.getByTestId('boo-says')).toBeVisible();
    await checkScreen(page, testInfo, 'onboarding', '1-disclaimer');

    await page.getByRole('button', { name: 'I understand' }).click();
    await expect(page.getByRole('radio', { name: 'Weekly injection' })).toBeVisible();
    await checkScreen(page, testInfo, 'onboarding', '2-cadence');
  });

  test('cadence offers exactly three options and weekly asks only for a weekday', async ({
    page,
  }, testInfo) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'I understand' }).click();
    await expect(page.getByRole('radio')).toHaveCount(3);
    await expect(page.getByRole('radio', { name: 'Weekly injection' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Daily' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Prefer not to say' })).toBeVisible();

    await page.getByRole('radio', { name: 'Weekly injection' }).check();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByLabel('Weekday of your weekly injection')).toBeVisible();
    // Only a weekday select: no free-text, number or time inputs, nothing about amounts.
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await expect(page.locator('input[type=number], input[type=time]')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText(/\b(mg|milligram|strength|units?)\b/i);
    await checkScreen(page, testInfo, 'onboarding', '3-weekday');

    await page.getByLabel('Weekday of your weekly injection').selectOption({ label: 'Monday' });
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('radio', { name: '100 g', exact: true })).toBeVisible();
  });

  test('preset target completes onboarding and persists across reload', async ({
    page,
  }, testInfo) => {
    await onboard(page, {
      cadence: 'Weekly injection',
      weekday: 'Monday',
      target: '100 g',
      excluded: ['Nuts'],
    });
    await expect(page.getByTestId('eaten')).toContainText('of 100 g');
    await checkScreen(page, testInfo, 'onboarding', '4-done-today');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
    await expect(page.getByTestId('eaten')).toContainText('of 100 g');
  });

  test('every optional step can be skipped', async ({ page }, testInfo) => {
    await onboard(page);
    await expect(page.getByTestId('empty-state').first()).toContainText('No target yet');
    await expect(page.getByRole('button', { name: 'Snap a meal' })).toBeVisible();
    await checkScreen(page, testInfo, 'onboarding', 'skipped-today');
  });

  test('guardrails: absolute range without weight', async ({ page }, testInfo) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'I understand' }).click();
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await page.getByRole('radio', { name: 'Custom grams' }).check();
    const msg = page.getByTestId('target-message');

    await page.getByLabel('Custom target (g per day)').fill('15');
    await expect(msg).toContainText('between 20 and 250');
    await page.getByLabel('Custom target (g per day)').fill('300');
    await expect(msg).toContainText('between 20 and 250');
    await checkScreen(page, testInfo, 'onboarding', 'guardrail-range');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('radio', { name: 'Custom grams' })).toBeVisible(); // did not advance

    await page.getByLabel('Custom target (g per day)').fill('90');
    await expect(msg).toHaveCount(0);
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('checkbox', { name: 'Dairy' })).toBeVisible();
  });

  test('guardrails with weight: refuses above 2.0 g/kg, warns but allows below 0.5 g/kg, g/kg range', async ({
    page,
  }, testInfo) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'I understand' }).click();
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await page.getByLabel('Weight in kg (optional)').fill('60');
    await page.getByRole('radio', { name: 'Custom grams' }).check();
    const msg = page.getByTestId('target-message');

    await page.getByLabel('Custom target (g per day)').fill('130');
    await expect(msg).toContainText("Targets above 2.0 g/kg a day aren't available here");
    await expect(msg).toContainText('care team');
    await checkScreen(page, testInfo, 'onboarding', 'guardrail-above-max');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('radio', { name: 'Custom grams' })).toBeVisible();

    await page.getByLabel('Custom target (g per day)').fill('25');
    await expect(msg).toContainText('below 0.5 g/kg');
    await expect(msg).toContainText('You can keep it');
    await checkScreen(page, testInfo, 'onboarding', 'guardrail-low-warning');

    await page.getByRole('radio', { name: /By weight/ }).check();
    await page.getByLabel(/Grams per kg/).fill('2');
    await expect(msg).toContainText('between 1.2 and 1.6');
    await page.getByLabel(/Grams per kg/).fill('1.4');
    await expect(msg).toHaveCount(0);

    // Low target is allowed: choose it and finish.
    await page.getByRole('radio', { name: 'Custom grams' }).check();
    await page.getByLabel('Custom target (g per day)').fill('25');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Finish setup' }).click();
    await expect(page.getByTestId('eaten')).toContainText('of 25 g');
  });

  test('g/kg without a weight asks for the weight', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'I understand' }).click();
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await page.getByRole('radio', { name: /By weight/ }).check();
    await page.getByLabel(/Grams per kg/).fill('1.3');
    await expect(page.getByTestId('target-message')).toContainText('Add your weight');
  });

  test('kidney flag: nothing pre-selected, asks for the care team number, accepts 20-250 without g/kg clamps', async ({
    page,
  }, testInfo) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'I understand' }).click();
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);

    await page.getByRole('checkbox', { name: 'I have kidney disease' }).check();
    await expect(page.getByRole('radio')).toHaveCount(0); // no preset or g/kg to pick from
    await expect(page.getByText(/does not suggest a number/)).toBeVisible();
    const field = page.getByLabel('Daily protein target from your care team (g)');
    await expect(field).toHaveValue('');
    await checkScreen(page, testInfo, 'onboarding', 'kidney-path');

    await field.fill('10');
    await expect(page.getByTestId('target-message')).toContainText(
      'Use the number your care team gave you',
    );
    await field.fill('260');
    await expect(page.getByTestId('target-message')).toContainText('between 20 and 250');
    await field.fill('45');
    await expect(page.getByTestId('target-message')).toHaveCount(0);
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Finish setup' }).click();
    await expect(page.getByTestId('eaten')).toContainText('of 45 g');
  });

  test('kidney flag with skip leaves no target and recommends none', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'I understand' }).click();
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await page.getByRole('checkbox', { name: 'I have kidney disease' }).check();
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await page.getByRole('button', { name: 'Finish setup' }).click();
    await expect(page.getByTestId('empty-state').first()).toContainText(
      'number from your care team',
    );
    await expect(page.getByTestId('meter')).toHaveCount(0);
  });

  test('keyboard only: complete onboarding without a pointer', async ({ page }, testInfo) => {
    await page.goto('/');
    await tabTo(page, /^I understand$/);
    await page.keyboard.press('Enter');

    await tabTo(page, /^Weekly injection$/);
    await page.keyboard.press('Space');
    await expect(page.getByRole('radio', { name: 'Weekly injection' })).toBeChecked();
    await tabTo(page, /^Continue$/);
    await page.keyboard.press('Enter');

    await tabTo(page, /^Weekday of your weekly injection$/);
    await page.keyboard.press('ArrowDown'); // Sunday
    await page.keyboard.press('ArrowDown'); // Monday
    await expect(page.getByLabel('Weekday of your weekly injection')).toHaveValue('1');
    await tabTo(page, /^Continue$/);
    await page.keyboard.press('Enter');

    // Radios form one tab stop; arrow keys move within the group (and select).
    await tabTo(page, /^80 g$/);
    await page.keyboard.press('ArrowDown'); // 100 g
    await page.keyboard.press('ArrowDown'); // 120 g
    await expect(page.getByRole('radio', { name: '120 g', exact: true })).toBeChecked();
    await checkScreen(page, testInfo, 'onboarding', 'keyboard-target');
    await tabTo(page, /^Continue$/);
    await page.keyboard.press('Enter');

    await tabTo(page, /^Fish$/);
    await page.keyboard.press('Space');
    await expect(page.getByRole('checkbox', { name: 'Fish' })).toBeChecked();
    await tabTo(page, /^Finish setup$/);
    expect(await focusedName(page)).toBe('Finish setup');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
    await expect(page.getByTestId('eaten')).toContainText('of 120 g');
  });
});
