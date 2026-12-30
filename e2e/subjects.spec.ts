import type { Page } from '@playwright/test';
import { addSubject, broken, card, expect, main, openVideo, setUp, test } from './youtube';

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
  await page.getByRole('button', { name: 'Add a subject' }).tap();
  await look(page, 'subject-add');
  await page.goBack();
  await addSubject(page, 'Programming');
  await page.getByRole('group', { name: 'Focus' }).getByRole('button', { name: 'Programming' }).tap();
  await expect(page.getByText(/About 6 of every 10 videos in All are about Programming/)).toBeVisible();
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
  await page.getByRole('button', { name: 'Add a subject' }).tap();
  await page.getByLabel('What do you want to get better at?').fill('Photoshop');
  await look(page, 'own-1-name');
  await page.getByRole('button', { name: 'Find teachers' }).tap();
  await expect(page.getByRole('heading', { name: 'Choose your teachers' })).toBeVisible();
  expect(youtube.searches).toHaveLength(2);
  await expect(page.getByText('Many of their new videos fit')).toBeVisible(); // Studio Notes also talks about other things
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
  await page.getByRole('button', { name: 'Remove this subject' }).scrollIntoViewIfNeeded();
  await look(page, 'own-edit-end');
  await page.getByRole('button', { name: 'Remove this subject' }).tap();
  await look(page, 'own-delete');
  await page.getByRole('button', { name: 'Delete it for good' }).tap();
  await expect(page.getByText('Photoshop is deleted.')).toBeVisible();
  await expect(list(page).getByRole('button', { name: 'Edit Photoshop' })).toHaveCount(0);
});

for (const [name, width, height] of [['small', 320, 640], ['laptop', 1280, 800]] as const) {
  test(`the new screens fit on a ${name} screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await setUp(page);
    await openList(page);
    for (const name of ['Programming', 'AI/ML', 'Business']) await addSubject(page, name);
    await expect(page.getByText(/You follow 5 subjects, which is the most/)).toBeVisible();
    await look(page, `subjects-list-${name}`);
    expect(await wide(page)).toBe(0);
    expect(await broken(page)).toEqual([]);
    await page.getByRole('button', { name: 'Add a subject' }).tap();
    await page.getByLabel('What do you want to get better at?').fill('Photoshop');
    await page.getByRole('button', { name: 'Find teachers' }).tap();
    await page.getByRole('checkbox', { name: /^Rohan Teaches/ }).check();
    await look(page, `own-2-teachers-${name}`);
    expect(await wide(page)).toBe(0);
    expect(await broken(page)).toEqual([]);
  });
}
test('the new screens in dark', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await setUp(page);
  await openList(page);
  await look(page, 'subjects-list-dark');
  await page.getByRole('button', { name: 'Add a subject' }).tap();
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
    await look(page, `setup-none-${width}`);
    for (const s of [/^AI Using/, /^Content/, /^Programming/, /^Business/, /^Communication/]) await page.getByRole('checkbox', { name: s }).check();
    await expect(page.getByRole('checkbox', { name: /^AI\/ML/ })).toBeDisabled();
    await look(page, `setup-five-${width}`);
    expect(await wide(page)).toBe(0);
    expect(await broken(page)).toEqual([]);
    await page.getByRole('button', { name: 'Continue' }).tap();
    await page.getByRole('button', { name: 'Start' }).tap();
    await nav(page).getByRole('button', { name: 'Communication' }).tap();
    await expect(page.getByRole('heading', { name: 'Start speaking English' })).toBeVisible();
    await expect(card(page, main('communication', 0)[0]!)).toBeVisible();
    await look(page, `communication-home-${width}`);
    expect(await wide(page)).toBe(0);
    expect(await broken(page)).toEqual([]);
    for (const [name, last] of [['Content', 'Get seen and grow'], ['AI', 'AI engineering']] as const) {
      await nav(page).getByRole('button', { name, exact: true }).tap();
      await page.getByRole('button', { name: 'See all steps' }).tap();
      await expect(page.getByText(last)).toBeVisible();
      await look(page, `steps-list-${name}-${width}`);
      expect(await wide(page)).toBe(0);
      expect(await broken(page)).toEqual([]);
      await page.getByRole('button', { name: 'Close' }).tap();
    }
  });
}

/* Changing a ready-made subject */
const steps = (page: Page) => page.locator('.lessons.edit b').allTextContents();
async function dragUp(page: Page, name: string, rows: number) {
  const grip = page.getByRole('button', { name: `Move: ${name}`, exact: true });
  await grip.scrollIntoViewIfNeeded();
  const box = (await grip.boundingBox())!, row = (await grip.locator('xpath=..').boundingBox())!;
  await page.mouse.move(box.x + 22, box.y + 26);
  await page.mouse.down();
  await page.mouse.move(box.x + 22, box.y + 26 - row.height * rows, { steps: 8 });
  await page.mouse.up();
}
for (const [width, colorScheme] of [[320, 'dark'], [412, 'light']] as const) {
  test(`a ready-made subject is changed to the person's own way (${width} wide)`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width, height: 860 });
    await setUp(page);
    await nav(page).getByRole('button', { name: 'AI', exact: true }).tap();
    await page.getByRole('button', { name: 'See all steps' }).tap();
    await look(page, `edit-0-steps-${width}`);
    await page.getByRole('button', { name: 'Edit steps' }).tap();
    await expect(page.getByRole('heading', { name: 'Edit AI' })).toBeVisible();
    await look(page, `edit-1-${width}`);
    expect(await wide(page)).toBe(0);
    expect(await broken(page)).toEqual([]);
    // Dragged to the front, it is learned now.
    await dragUp(page, 'Useful AI tools', 2);
    await expect.poll(() => steps(page)).toEqual(expect.arrayContaining(['Useful AI tools']));
    expect((await steps(page)).slice(0, 3)).toEqual(['Useful AI tools', 'Understand AI', 'Prompting']);
    await expect(page.locator('.lessons.edit .open').first()).toContainText('You are here.');
    // A step of the person.
    await page.getByRole('button', { name: 'Add a step' }).tap();
    await page.getByLabel('Name of the step').fill('Cursor');
    await look(page, `edit-2-add-${width}`);
    await page.getByRole('button', { name: 'Add step' }).tap();
    await expect.poll(async () => (await steps(page)).at(-1)).toBe('Cursor');
    // The name is saved with the phone's Back.
    await page.locator('.lessons.edit .open').first().tap();
    await page.getByLabel('Name of the step').fill('My daily tools');
    await look(page, `edit-3-step-${width}`);
    expect(await wide(page)).toBe(0);
    expect(await broken(page)).toEqual([]);
    await page.goBack();
    await expect.poll(async () => (await steps(page))[0]).toBe('My daily tools');
    // A lesson from a link becomes a main lesson.
    await page.locator('.lessons.edit .open').first().tap();
    await page.getByRole('button', { name: 'Add lessons' }).tap();
    await page.getByLabel('Search, or paste a YouTube link').fill('https://youtu.be/chosenbyme1');
    await page.getByRole('region', { name: 'Add lessons' }).getByRole('button', { name: /Lesson chosenbyme1/ }).tap();
    await look(page, `edit-4-lessons-${width}`);
    await page.getByRole('button', { name: 'Back to the step' }).tap();
    await expect(page.getByRole('region', { name: 'Edit step' }).locator('b').last()).toContainText('chosenbyme1');
    await dragUp(page, 'Lesson chosenbyme1', 3);
    await expect.poll(async () => (await page.getByRole('region', { name: 'Edit step' }).locator('b').allTextContents())[0]).toBe('Lesson chosenbyme1');
    await page.goBack();
    // One step is removed, and can come back.
    await page.locator('.lessons.edit .open').nth(2).tap();
    await page.getByRole('button', { name: 'Remove this step' }).tap();
    await expect(page.getByText('Prompting is removed.')).toBeVisible();
    await page.getByRole('button', { name: 'Remove this subject' }).scrollIntoViewIfNeeded();
    await look(page, `edit-5-end-${width}`);
    await page.getByRole('button', { name: 'Change teachers' }).tap();
    await look(page, `edit-6-teachers-${width}`);
    expect(await wide(page)).toBe(0);
    expect(await broken(page)).toEqual([]);
    await page.goBack();
    await page.getByRole('button', { name: 'Back to feed' }).tap();
    await expect(page.getByRole('heading', { name: 'My daily tools' })).toBeVisible();
    await expect(card(page, 'chosenbyme1')).toContainText('Main lesson');
    await look(page, `edit-7-home-${width}`);
    // All of it is there after closing the app, and the lesson opens its step's next one.
    await page.reload();
    await nav(page).getByRole('button', { name: 'AI', exact: true }).tap();
    await expect(page.getByRole('heading', { name: 'My daily tools' })).toBeVisible();
    await openVideo(page, 'chosenbyme1');
    await page.getByRole('region', { name: 'Watch' }).getByRole('button', { name: 'Done' }).tap();
    await page.getByRole('button', { name: 'Skip' }).tap();
    await expect(page.getByText(/^1 of 4 main lessons done/)).toBeVisible();
    // Back to the original.
    await openList(page);
    await page.getByRole('button', { name: 'Edit AI', exact: true }).tap();
    await page.getByRole('button', { name: 'Go back to the original' }).tap();
    await look(page, `edit-8-original-${width}`);
    await page.getByRole('button', { name: 'Go back', exact: true }).tap();
    await expect.poll(async () => (await steps(page)).slice(0, 3)).toEqual(['Understand AI', 'Prompting', 'Useful AI tools']);
  });
}
test('a person who only wants a subject of their own', async ({ page }) => {
  await page.goto('');
  await page.getByRole('checkbox', { name: /I agree/ }).check();
  await page.getByRole('button', { name: 'Continue' }).tap();
  await page.getByLabel('Your YouTube key').fill('a-pretend-key');
  await page.getByRole('button', { name: 'Check my key' }).tap();
  await page.getByRole('checkbox', { name: /^Something else/ }).check();
  await page.getByRole('button', { name: 'Continue' }).tap();
  await page.getByRole('button', { name: 'Start' }).tap();
  await page.goBack(); // not now
  await expect(page.getByRole('heading', { name: 'Choose what to learn' })).toBeVisible();
  await look(page, 'home-empty');
  await page.getByRole('button', { name: 'Choose subjects' }).tap();
  await look(page, 'subjects-none');
  await page.getByRole('button', { name: 'Add a subject' }).tap();
  await page.getByLabel('What do you want to get better at?').fill('Photoshop');
  await page.getByRole('button', { name: 'Find teachers' }).tap();
  await page.getByRole('checkbox', { name: /^Asha Designs/ }).check();
  await page.getByRole('button', { name: 'Continue' }).tap();
  await page.getByRole('button', { name: 'Add Photoshop' }).tap();
  await expect(nav(page).getByRole('button')).toHaveText(['Photoshop']);
  await expect(page.locator('main [data-card]').first()).toBeVisible();
});
