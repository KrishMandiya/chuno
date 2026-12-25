import type { Page } from '@playwright/test';
import { addSubjects, broken, expect, setUp, test } from './youtube';

const look = (page: Page, name: string) => page.screenshot({ path: `test-results/look/${name}.png` });
const nav = (page: Page) => page.getByRole('navigation', { name: 'Subjects' });
/** An own subject whose steps are written in everyday words. */
async function make(page: Page, steps: string) {
  await page.getByRole('button', { name: 'Your subjects' }).tap();
  await page.getByRole('button', { name: 'Add a subject' }).tap();
  await page.getByLabel('What do you want to get better at?').fill('Photoshop');
  await page.getByRole('button', { name: 'Find teachers' }).tap();
  await page.getByRole('checkbox', { name: /^Asha Designs/ }).check();
  await page.getByRole('button', { name: 'Continue' }).tap();
  await page.getByRole('radio', { name: /^My own steps/ }).check();
  await page.getByLabel('Your steps, one on each line').fill(steps);
  await page.getByRole('button', { name: 'Add Photoshop' }).tap();
  await expect(nav(page).getByRole('button', { name: 'Photoshop' })).toHaveAttribute('aria-pressed', 'true');
}

for (const [width, colorScheme] of [[320, 'light'], [360, 'dark']] as const) {
  test(`a step in everyday words gets videos, and Undo stays one word (${width} wide)`, async ({ page, youtube }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width, height: 780 });
    await setUp(page);
    await make(page, 'Layers\nDifferent work by famous designers from india\nText effects');
    await expect(page.locator('main [data-card]').first()).toBeVisible();
    const before = youtube.searches.length;
    await page.getByRole('button', { name: 'See all steps' }).tap();
    await page.getByRole('button', { name: /^2 ?Different work/ }).tap();
    await expect(page.getByText(/^You are now on Different work/)).toBeVisible();
    await expect(page.locator('main [data-card]').first()).toBeVisible();
    await look(page, `own-step-${width}`);
    expect(await broken(page)).toEqual([]);
    const undo = (await page.getByRole('button', { name: 'Undo' }).boundingBox())!, toast = (await page.locator('.toast').boundingBox())!;
    expect(undo.x + undo.width).toBeLessThanOrEqual(toast.x + toast.width);
    expect(youtube.searches.slice(before)).toEqual(['Different work by famous designers from india Photoshop']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    // The videos are still there after closing the app, without another search.
    const n = await page.locator('main [data-card]').count();
    await page.reload();
    await nav(page).getByRole('button', { name: 'Photoshop' }).tap();
    await expect(page.locator('main [data-card]')).toHaveCount(n);
    expect(youtube.searches).toHaveLength(before + 1);
  });
}

test('a step for which YouTube has nothing says what to do', async ({ page, youtube }) => {
  await setUp(page);
  await make(page, 'Layers\nZzyzx');
  await expect(page.locator('main [data-card]').first()).toBeVisible();
  youtube.nothing = true;
  await page.getByRole('button', { name: 'I know this step' }).tap();
  await expect(page.getByRole('heading', { name: 'No videos found' })).toBeVisible();
  await look(page, 'own-step-none');
  await page.getByRole('button', { name: 'Edit steps' }).tap();
  await expect(page.getByRole('heading', { name: 'Edit Photoshop' })).toBeVisible();
});

test('the arrows are for a mouse: a finger never sees them', async ({ page }) => {
  await setUp(page);
  await addSubjects(page);
  const arrows = page.locator('.arrow:visible');
  await nav(page).getByRole('button', { name: 'Business' }).tap();
  await expect(arrows).toHaveCount(0);
  await look(page, 'phone-no-arrows');
});
