import type { Page } from '@playwright/test';
import { card, expect, main, setUp, test } from './youtube';

const look = (page: Page, name: string) => page.screenshot({ path: `test-results/look/${name}.png` });
const nav = (page: Page) => page.getByRole('navigation', { name: 'Subjects' });
const list = (page: Page) => page.getByRole('region', { name: 'Your subjects' });
const openList = async (page: Page) => { await page.getByRole('button', { name: 'Your subjects' }).tap(); await expect(list(page)).toBeVisible(); };
/** How far anything runs over the right edge, also inside a screen on top of Home. */
const wide = (page: Page) => page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('.screen')].map((s) => s.scrollWidth - s.clientWidth)));

test('follow Programming, put it in focus, and learn from it', async ({ page, youtube }) => {
  await setUp(page);
  await expect(card(page, main('ai', 0)[0]!)).toBeVisible();
  await openList(page);
  await look(page, 'subjects-list');
  await page.getByRole('checkbox', { name: /^Programming/ }).check();
  await page.getByRole('group', { name: 'Focus' }).getByRole('button', { name: 'Programming' }).tap();
  await expect(page.getByText(/About 6 of every 10 videos in All are about Content and Programming/)).toBeVisible();
  await look(page, 'subjects-list-focus');
  await page.goBack(); // the phone's own Back
  await nav(page).getByRole('button', { name: 'Programming' }).tap();
  await expect(page.getByRole('heading', { name: 'Start with Python' })).toBeVisible();
  await expect(card(page, main('programming', 0)[0]!)).toBeVisible();
  // The whole name can be read, also when it is long.
  const name = (await nav(page).getByRole('button', { name: 'Programming' }).boundingBox())!, row = (await nav(page).boundingBox())!;
  expect(name.x).toBeGreaterThanOrEqual(row.x);
  expect(name.x + name.width).toBeLessThanOrEqual(row.x + row.width);
  await look(page, 'programming-home');
  expect(youtube.requests.some((r) => r.includes(main('programming', 0)[0]!))).toBe(true);
  await page.reload();
  await expect(nav(page).getByRole('button', { name: 'Programming' })).toBeVisible();
});

test('make a subject of your own: Back goes one part back, and the feed is ready at the end', async ({ page, youtube }) => {
  await setUp(page);
  await openList(page);
  await page.getByRole('button', { name: 'Add your own subject' }).tap();
  await page.getByLabel('What do you want to get better at?').fill('Photoshop');
  await look(page, 'own-1-name');
  await page.getByRole('button', { name: 'Find teachers' }).tap();
  await expect(page.getByRole('heading', { name: 'Choose your teachers' })).toBeVisible();
  expect(youtube.searches).toHaveLength(2);
  await expect(page.getByText('17 of 50 videos fit')).toBeVisible(); // Studio Notes also talks about other things
  await page.getByRole('checkbox', { name: /^Asha Designs/ }).check();
  await page.getByRole('checkbox', { name: /^Pixel Path/ }).check();
  await look(page, 'own-2-teachers');
  await page.getByRole('button', { name: 'Continue' }).tap();
  await expect(page.getByRole('heading', { name: 'Choose the steps' })).toBeVisible();
  await look(page, 'own-3-steps');
  await page.goBack();
  await expect(page.getByRole('checkbox', { name: /^Pixel Path/ })).toBeChecked(); // nothing is lost
  await page.getByRole('button', { name: 'Continue' }).tap();
  await page.getByRole('radio', { name: /^My own steps/ }).check();
  await page.getByLabel('Your steps, one on each line').fill('Layers\nMasks\nText effects');
  await look(page, 'own-3-steps-named');
  await page.getByRole('button', { name: 'Add Photoshop' }).tap();
  await expect(nav(page).getByRole('button', { name: 'Photoshop' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Layers' })).toBeVisible();
  await expect(page.locator('main [data-card]').first()).toBeVisible();
  await look(page, 'own-home');
  await expect(page.locator('main [data-card]').first()).toContainText('layers');
  expect(youtube.searches).toHaveLength(2);
  // Back leaves the app from here, it does not open the form again.
  await openList(page);
  await look(page, 'subjects-list-own');
  await page.getByRole('button', { name: 'Edit Photoshop' }).tap();
  await expect(page.getByRole('region', { name: 'Edit subject' })).toBeVisible();
  await page.screenshot({ path: 'test-results/look/own-edit.png' });
  await page.getByRole('button', { name: 'Delete this subject' }).scrollIntoViewIfNeeded();
  await look(page, 'own-edit-end');
  await page.getByRole('button', { name: 'Delete this subject' }).tap();
  await look(page, 'own-delete');
  await page.getByRole('button', { name: 'Delete', exact: true }).tap();
  await expect(page.getByText('Photoshop is deleted.')).toBeVisible();
  await expect(list(page).getByRole('checkbox', { name: /^Photoshop/ })).toHaveCount(0);
});

for (const [name, width, height] of [['small', 320, 640], ['laptop', 1280, 800]] as const) {
  test(`the new screens fit on a ${name} screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await setUp(page);
    await openList(page);
    for (const s of [/^Programming/, /^AI\/ML/, /^Business/]) await page.getByRole('checkbox', { name: s }).check();
    await expect(page.getByText(/You follow 5 subjects, which is the most/)).toBeVisible();
    await look(page, `subjects-list-${name}`);
    expect(await wide(page)).toBe(0);
    await page.getByRole('button', { name: 'Add your own subject' }).tap();
    await page.getByLabel('What do you want to get better at?').fill('Photoshop');
    await page.getByRole('button', { name: 'Find teachers' }).tap();
    await page.getByRole('checkbox', { name: /^Rohan Teaches/ }).check();
    await look(page, `own-2-teachers-${name}`);
    expect(await wide(page)).toBe(0);
  });
}
test('the new screens in dark', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await setUp(page);
  await openList(page);
  await look(page, 'subjects-list-dark');
  await page.getByRole('button', { name: 'Add your own subject' }).tap();
  await page.getByLabel('What do you want to get better at?').fill('Photoshop');
  await page.getByRole('button', { name: 'Find teachers' }).tap();
  await page.getByRole('checkbox', { name: /^Asha Designs/ }).check();
  await look(page, 'own-2-teachers-dark');
});

for (const [width, colorScheme] of [[320, 'light'], [412, 'dark']] as const) {
  test(`Communication from setup to the first lesson, and seven steps on a ${width} wide phone`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width, height: 780 });
    await page.goto('');
    await page.getByRole('checkbox', { name: /I agree/ }).check();
    await page.getByRole('button', { name: 'Continue' }).tap();
    await page.getByLabel('Your YouTube key').fill('a-pretend-key');
    await page.getByRole('button', { name: 'Check my key' }).tap();
    for (const s of [/^Programming/, /^Business/, /^Communication/]) await page.getByRole('checkbox', { name: s }).check();
    await expect(page.getByRole('checkbox', { name: /^AI\/ML/ })).toBeDisabled();
    await look(page, `setup-five-${width}`);
    expect(await wide(page)).toBe(0);
    await page.getByRole('button', { name: 'Continue' }).tap();
    await page.getByRole('button', { name: 'Start' }).tap();
    await nav(page).getByRole('button', { name: 'Communication' }).tap();
    await expect(page.getByRole('heading', { name: 'Start speaking English' })).toBeVisible();
    await expect(card(page, main('communication', 0)[0]!)).toBeVisible();
    await look(page, `communication-home-${width}`);
    expect(await wide(page)).toBe(0);
    for (const [name, last] of [['Content', 'Get seen and grow'], ['AI', 'AI engineering']] as const) {
      await nav(page).getByRole('button', { name, exact: true }).tap();
      await page.getByRole('button', { name: 'See all steps' }).tap();
      await expect(page.getByText(last)).toBeVisible();
      await look(page, `steps-list-${name}-${width}`);
      expect(await wide(page)).toBe(0);
      await page.getByRole('button', { name: 'Close' }).tap();
    }
  });
}
