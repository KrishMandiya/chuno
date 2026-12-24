import { card, expect, main, openVideo, setUp, test } from './youtube';
import type { Page } from '@playwright/test';

const first = main('ai', 0)[0]!;
const LIST = 'https://youtube.com/playlist?list=PLu0W_9lII9agwh1XjRt242xIpHhPT2llg';
const courses = (page: Page) => page.getByRole('group', { name: 'Feed' }).getByRole('button', { name: 'Courses' }).tap();
const course = (page: Page) => page.getByRole('region', { name: 'Course', exact: true });
async function make(page: Page, name: string) {
  await courses(page);
  await page.getByRole('button', { name: 'New course' }).tap();
  await page.getByLabel('Name of the course').fill(name);
  await page.getByRole('button', { name: 'Create course' }).tap();
  await expect(course(page).getByRole('heading', { name })).toBeVisible();
}

test('an own course from a playlist and a search, also after closing the app', async ({ page, youtube }) => {
  await setUp(page);
  await expect(card(page, first)).toBeVisible();
  await make(page, 'Python');
  await course(page).getByRole('button', { name: 'Add lessons' }).tap();
  const add = page.getByRole('region', { name: 'Add lessons' }), field = add.getByLabel('Search, or paste a YouTube link');
  await field.fill(LIST);
  await add.getByRole('button', { name: 'Add all 6 lessons' }).tap();
  await expect(add.getByText('All of them are in your course.')).toBeVisible();
  expect(youtube.searches).toEqual([]);
  await field.fill('loops');
  await add.getByRole('button', { name: 'Search YouTube' }).tap();
  await add.getByRole('button', { name: /Found on YouTube 1/ }).tap();
  await expect(add.getByText('Python: 7 lessons')).toBeVisible();
  expect(youtube.searches).toEqual(['Python loops']);
  await page.goBack();
  await course(page).getByRole('button', { name: 'Start lesson 1' }).tap();
  await expect(page.getByText('Lesson 1 of 7 in Python')).toBeVisible();
  await page.getByRole('region', { name: 'Watch' }).getByRole('button', { name: 'Done' }).tap();
  await expect(course(page).getByRole('button', { name: 'Continue with lesson 2' })).toBeVisible();
  await page.reload();
  await courses(page);
  await expect(page.getByRole('button', { name: /Python.*1 of 7 lessons done/ })).toBeVisible();
});

for (const width of [320, 360, 412, 1280]) {
  test(`the buttons under a video are tidy (${width} wide)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await setUp(page);
    await openVideo(page, first);
    const look = () => page.evaluate(() => {
      const all = [...document.querySelectorAll<HTMLElement>('.more button')], boxes = all.map((b) => b.getBoundingClientRect());
      const panel = document.querySelector('.more')!.getBoundingClientRect(), done = document.querySelector('.acts > .button')!.getBoundingClientRect();
      const lines = all.map((b) => { const r = document.createRange(); r.selectNodeContents(b.lastChild!); return Math.round(r.getBoundingClientRect().height); });
      return {
        names: all.map((b) => b.textContent),
        oneRow: new Set(boxes.map((b) => Math.round(b.top))).size === 1 && new Set(boxes.map((b) => Math.round(b.height))).size === 1,
        oneLineEach: Math.max(...lines) < 20,
        inside: boxes[0]!.left >= panel.left && boxes.at(-1)!.right <= panel.right + 0.5 && all.every((b) => b.scrollWidth <= b.clientWidth),
        large: boxes.every((b) => b.width >= 44 && b.height >= 44),
        sameEdges: Math.abs(Math.min(done.left, panel.left) - 20 - (document.querySelector('.watch .inner')!.getBoundingClientRect().left)) < 1,
      };
    });
    const good = { oneRow: true, oneLineEach: true, inside: true, large: true, sameEdges: true };
    expect(await look()).toEqual({ names: ['Save', 'Add to course', 'Too hard', 'Not useful'], ...good });
    await page.locator('.acts').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `test-results/look/acts-${width}.png` });
    await page.getByRole('button', { name: 'Add to course' }).tap();
    await page.getByLabel('Name of the new course').fill('Python');
    await page.getByRole('button', { name: 'Create and add' }).tap();
    await page.getByRole('button', { name: 'Save', exact: true }).tap();
    expect(await look()).toEqual({ names: ['Saved', 'In a course', 'Too hard', 'Not useful'], ...good });
    // What opens is under the player, never on it.
    const free = await page.evaluate(() => document.querySelector('.to-course')!.getBoundingClientRect().top >= document.querySelector('.acts')!.getBoundingClientRect().bottom && !document.querySelector('dialog'));
    expect(free).toBe(true);
  });
}
for (const colorScheme of ['light', 'dark'] as const) {
  test(`the screens of own courses fit a phone (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    const check = async (name: string) => {
      const r = await page.evaluate(() => ({
        wide: document.documentElement.scrollWidth - innerWidth,
        small: [...document.querySelectorAll<HTMLElement>('button, input:not([type=checkbox])')].filter((b) => !b.closest('[inert]') && b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent),
      }));
      expect(r, name).toEqual({ wide: 0, small: [] });
      await page.screenshot({ path: `test-results/look/${name}-${colorScheme}.png` });
    };
    await setUp(page);
    await expect(card(page, first)).toBeVisible();
    await courses(page);
    await expect(page.getByRole('button', { name: /Claude Code from zero/ })).toBeVisible();
    await check('my-empty');
    await page.getByRole('button', { name: 'New course' }).tap();
    await check('my-new');
    await page.getByLabel('Name of the course').fill('Python');
    await page.getByRole('button', { name: 'Create course' }).tap();
    await check('my-course-empty');
    await course(page).getByRole('button', { name: 'Add lessons' }).tap();
    await check('add-empty');
    await page.getByLabel('Search, or paste a YouTube link').fill(LIST);
    await expect(page.getByRole('button', { name: 'Add all 6 lessons' })).toBeVisible();
    await page.locator('.pick').first().tap();
    await check('add-list');
    await page.getByRole('button', { name: /Add the other/ }).tap();
    await page.getByLabel('Search, or paste a YouTube link').fill('sound design');
    await expect(page.getByRole('heading', { name: 'From your channels' })).toBeVisible();
    await check('add-search');
    await page.goBack();
    await check('my-course');
    await page.getByRole('button', { name: 'Edit' }).tap();
    await check('my-edit');
    await page.getByRole('button', { name: 'Delete this course' }).tap();
    await check('my-delete');
    await page.getByRole('button', { name: 'Keep it' }).tap();
    await page.goBack();
    await check('my-courses');
  });
}
