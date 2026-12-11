// Critical journey: onboarding → targets → log → persists after reload → nutrition + event → workout → progress + monthly shape → backup → delete → restore.
import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

// accessibility: axe WCAG 2.1 A/AA on every screen and sheet; violations are collected and asserted at the end
const a11y: string[] = [];
const audit = async (page: Page, where: string) => {
  await page.waitForTimeout(450); // entrance animations change opacity, which skews contrast checks
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('canvas').analyze();
  for (const v of violations) a11y.push(`${where}: ${v.id} (${v.impact}) ${v.help} → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
};

const shots = process.env.SHOTS; // set to a folder to save screenshots for design review
const shot = async (page: Page, name: string, fullPage = false) => {
  if (!shots) return;
  await page.waitForTimeout(700); // let entrance animations finish
  await page.screenshot({ path: `${shots}/${name}.png`, fullPage });
};

test('first run to restore', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto('/');
  await expect(page).toHaveURL(/#\/welcome/);

  // 1 about you: Continue is refused until valid
  await page.getByRole('button', { name: /Continue/ }).click();
  await expect(page.getByText('Add a name or nickname.')).toBeVisible();
  await page.getByLabel('Name or nickname').fill('Sample');
  await page.getByLabel('Date of birth').fill('1996-06-15');
  await page.getByLabel(/^Height/).fill('175');
  await shot(page, '1-onboarding');
  await audit(page, 'onboarding');
  await page.getByRole('button', { name: /Continue/ }).click();

  // 2 weight and goal: a target above current weight is rejected for fat loss
  await page.getByLabel(/^Current weight/).fill('88');
  await page.getByLabel(/^Target weight/).fill('90');
  await page.getByRole('button', { name: /Continue/ }).click();
  await expect(page.getByText(/target should be below/)).toBeVisible();
  await page.getByLabel(/^Target weight/).fill('76');
  await page.getByRole('button', { name: /Continue/ }).click();

  // 3–7: defaults (light activity, 10k steps, Tue/Sat veg), then flip Thursday to veg
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: /Continue/ }).click();
  await page.getByRole('button', { name: /Thu: non-vegetarian/ }).click();
  await expect(page.getByText('3 veg days, 4 non-veg days')).toBeVisible();
  await shot(page, '2-food-week');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /Continue/ }).click();

  // 8 plan preview: Mifflin-St Jeor for 88 kg / 175 cm / 30 y, light, 0.5 kg/wk → 1,965 kcal, 140 g protein
  await expect(page.getByText('1,965')).toBeVisible();
  await expect(page.getByText('Protein 140 g')).toBeVisible();
  await page.getByRole('button', { name: /Start my plan/ }).click();

  // home
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await expect(page.locator('.hud').filter({ hasText: 'ENERGY' })).toContainText('1,965');
  await expect(page.locator('.hud').filter({ hasText: 'STEPS' })).toContainText('10,000');
  await page.waitForTimeout(1800); // hologram materializes
  await shot(page, '3-home', true);
  await audit(page, 'home');

  // backup reminder: a 40-day-old backup brings the card; "remind me in a week" hides it and survives a reload
  await expect(page.getByRole('region', { name: 'Backup reminder' })).toHaveCount(0);
  const old = new Date(Date.now() - 40 * 86_400_000).toISOString().slice(0, 10);
  await page.evaluate((d) => localStorage.setItem('habito.lastBackup', d), old);
  await page.reload();
  const reminder = page.getByRole('region', { name: 'Backup reminder' });
  await expect(reminder).toContainText(`Your last backup was ${old}`);
  await expect(reminder.getByRole('link', { name: 'Back up now' })).toHaveAttribute('href', '#/profile');
  await audit(page, 'home with backup reminder');
  await reminder.getByRole('button', { name: 'Remind me in a week' }).click();
  await expect(reminder).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.hud').filter({ hasText: 'ENERGY' })).toBeVisible();
  await expect(reminder).toHaveCount(0);

  // log today
  await page.getByRole('button', { name: 'Log', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Log today' });
  await sheet.getByLabel('Weight (kg)').fill('87.2');
  await sheet.getByLabel('Steps').fill('6420');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: /\+250 ml/ }).click();
  await expect(page.locator('.hud').filter({ hasText: 'STEPS' })).toContainText('3,580');
  await expect(page.getByRole('button', { name: /Water: 0.3 L/ })).toBeVisible(); // committed before we reload

  // persists after reload
  await page.reload();
  await expect(page.locator('.hud').filter({ hasText: 'WEIGHT' })).toContainText('87.2');
  await expect(page.getByRole('button', { name: /Water: 0.3 L/ })).toBeVisible();

  // nutrition: today's plan, log a planned meal, add a food by search, flip the day veg/non-veg
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Nutrition' }).click();
  await expect(page.getByRole('heading', { name: 'Nutrition' })).toBeVisible();
  const firstMeal = page.getByRole('region', { name: 'Breakfast' });
  await firstMeal.getByRole('button', { name: /Ate this/ }).click();
  await expect(firstMeal.getByRole('button', { name: /Logged/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Add food' }).click();
  const add = page.getByRole('dialog', { name: 'Add food' });
  await add.getByLabel(/Search foods/).fill('kela');
  await add.getByRole('button', { name: /Banana/ }).click();
  await add.getByRole('button', { name: /More servings/ }).click();
  await add.getByRole('button', { name: /^Add to/ }).click();
  await expect(page.locator('section').filter({ hasText: 'Logged' }).getByText('2 × Banana')).toBeVisible();
  const dayToggle = page.getByRole('group', { name: "This day's food" });
  await dayToggle.locator('button[aria-pressed="false"]').click();
  await expect(page.getByText('Changed for this date only.')).toBeVisible();
  await page.getByRole('button', { name: 'Plan an event' }).click();
  const plan = page.getByRole('dialog', { name: 'Plan an event' });
  await expect(plan.getByText(/covered/)).toBeVisible();
  await plan.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('region', { name: 'Events' }).getByText(/Wedding ·/)).toBeVisible();
  await shot(page, '6-nutrition', true);
  await audit(page, 'nutrition');
  await page.getByRole('link', { name: 'Home' }).click();
  await expect(page.getByRole('button', { name: /^Calories: [1-9]/ })).toBeVisible();

  // workout: pick a training day, open an exercise, log a set (rest timer starts), undo it, log again; add an activity
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Workout' }).click();
  await expect(page.getByRole('heading', { name: 'Workout' })).toBeVisible();
  await page.locator('.day-toggle button').filter({ hasNotText: 'Rest' }).first().click();
  const firstExercise = page.locator('.meal-items button').first();
  const exerciseName = (await firstExercise.locator('.ex-name').textContent())!;
  await firstExercise.click();
  const ex = page.getByRole('dialog', { name: exerciseName });
  await expect(ex.getByRole('img', { name: /animated demonstration/ })).toBeVisible();
  await ex.getByRole('button', { name: 'Log set 1' }).click();
  await expect(ex.getByRole('timer')).toBeVisible();
  await shot(page, '7-exercise');
  await audit(page, 'exercise sheet');
  await ex.getByRole('button', { name: 'Skip' }).click();
  await ex.getByRole('button', { name: /Undo last set/ }).click();
  await expect(ex.getByRole('button', { name: 'Log set 1' })).toBeVisible();
  await ex.getByRole('button', { name: 'Log set 1' }).click();
  await ex.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('button', { name: new RegExp(`^${exerciseName} ?, .*1 of 3 sets done`) })).toBeVisible();
  // swap the second exercise for another in the same slot, then see it marked in the session
  const second = page.locator('.meal-items button').nth(1);
  const secondName = (await second.locator('.ex-name').textContent())!;
  await second.click();
  const sx = page.getByRole('dialog', { name: secondName });
  await sx.getByRole('button', { name: 'Swap exercise' }).click();
  const choice = sx.getByRole('group', { name: 'Swap for' }).getByRole('button').first();
  const swappedTo = (await choice.textContent())!;
  await choice.click();
  await expect(page.getByRole('dialog', { name: swappedTo })).toBeVisible();
  await page.getByRole('dialog', { name: swappedTo }).getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.meal-items').getByText('swapped in')).toBeVisible();
  await page.getByRole('button', { name: 'Activity' }).click();
  const act = page.getByRole('dialog', { name: 'Add activity' });
  await act.getByRole('button', { name: /Cycling/ }).click();
  await act.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(/\+\d+ kcal to eat/)).toBeVisible();
  await shot(page, '8-workout', true);
  await audit(page, 'workout');

  // progress
  await page.getByRole('link', { name: 'Progress' }).click();
  await expect(page.getByRole('heading', { name: 'Progress' })).toBeVisible();
  await expect(page.locator('li').filter({ hasText: '87.2 kg' })).toHaveCount(1); // same-day weigh-in replaced the onboarding one
  // two months of tape measurements → two holograms side by side
  const d = new Date();
  const lastMonth = new Date(d.getFullYear(), d.getMonth() - 1, 15);
  const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  for (const [date, waist] of [[iso(lastMonth), '94'], [iso(d), '91.5']]) {
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    const m = page.getByRole('dialog', { name: 'Add measurements' });
    await m.getByLabel('Date').fill(date);
    await m.getByLabel('Waist (cm)').fill(waist);
    await m.getByLabel('Neck (cm)').fill('39');
    await m.getByRole('button', { name: 'Save' }).click();
  }
  await expect(page.getByRole('img', { name: /^Body shape, / })).toHaveCount(2);
  await expect(page.getByRole('img', { name: /waist 91\.5 cm/ })).toBeVisible();
  await page.waitForTimeout(1500); // holograms materialize
  await shot(page, '4-progress', true);
  await audit(page, 'progress');

  // weekly review: this week's training shows, achievements are earned from what was logged
  await page.getByRole('link', { name: /Weekly review/ }).click();
  await expect(page.getByRole('heading', { name: 'Weekly review' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Week summary' }).getByText(/^1 of \d planned/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Achievements' }).getByText(/Earned/).first()).toBeVisible();
  await expect(page.getByRole('img', { name: /^Last 8 weeks/ })).toBeVisible();
  await shot(page, '9-review', true);
  await audit(page, 'review');

  // backup
  await page.getByRole('link', { name: 'Profile' }).click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: /Back up/ }).click();
  const backup = JSON.parse(await readFile((await (await dl).path())!, 'utf8'));
  expect(backup.app).toBe('habito');
  expect(backup.tables.weighIns).toEqual([{ date: expect.any(String), kg: 87.2 }]);
  expect(backup.tables.foodLogs.length).toBeGreaterThan(1);
  expect(backup.tables.dayPlans.length).toBe(2); // the veg flip and the exercise swap
  expect(backup.tables.sets.length).toBe(1);
  expect(backup.tables.activities.length).toBe(1);
  expect(backup.tables.events.length).toBe(1);
  expect(backup.tables.measurements.length).toBe(2);
  await shot(page, '5-profile', true);
  await audit(page, 'profile');

  // delete everything → back to welcome
  page.on('dialog', (d) => d.accept());
  await page.getByRole('button', { name: /Delete all data/ }).click();
  await expect(page).toHaveURL(/#\/welcome/);

  // restore on a "new device": a non-backup file is refused, the real backup brings everything back
  const input = page.locator('input[type=file]');
  await input.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"other"}') });
  await expect(page.getByText(/not a Habito backup/)).toBeVisible();
  await input.setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.locator('.hud').filter({ hasText: 'WEIGHT' })).toContainText('87.2');

  expect(a11y, a11y.join('\n')).toEqual([]);
  expect(errors.filter((e) => !/WebGL|GPU stall/i.test(e))).toEqual([]);
});
