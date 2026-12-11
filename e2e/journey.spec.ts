// Critical journey: onboarding → targets → log → persists after reload → progress → backup → delete → restore.
import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const shots = process.env.SHOTS; // set to a folder to save screenshots for design review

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
  if (shots) await page.waitForTimeout(700), await page.screenshot({ path: `${shots}/1-onboarding.png` });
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
  if (shots) await page.waitForTimeout(700), await page.screenshot({ path: `${shots}/2-food-week.png` });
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
  if (shots) await page.screenshot({ path: `${shots}/3-home.png`, fullPage: true });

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

  // progress
  await page.getByRole('link', { name: 'Progress' }).click();
  await expect(page.getByRole('heading', { name: 'Progress' })).toBeVisible();
  await expect(page.locator('li').filter({ hasText: '87.2 kg' })).toHaveCount(1); // same-day weigh-in replaced the onboarding one
  if (shots) await page.waitForTimeout(700), await page.screenshot({ path: `${shots}/4-progress.png`, fullPage: true });

  // backup
  await page.getByRole('link', { name: 'Profile' }).click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: /Back up/ }).click();
  const backup = JSON.parse(await readFile((await (await dl).path())!, 'utf8'));
  expect(backup.app).toBe('habito');
  expect(backup.tables.weighIns).toEqual([{ date: expect.any(String), kg: 87.2 }]);
  if (shots) await page.waitForTimeout(700), await page.screenshot({ path: `${shots}/5-profile.png`, fullPage: true });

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

  expect(errors.filter((e) => !/WebGL|GPU stall/i.test(e))).toEqual([]);
});
