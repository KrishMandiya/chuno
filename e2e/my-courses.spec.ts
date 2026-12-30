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

test('a backup moves a course and its progress to another device', async ({ page, browser, youtube }) => {
  await setUp(page);
  await expect(card(page, first)).toBeVisible();
  await make(page, 'Python');
  await course(page).getByRole('button', { name: 'Add lessons' }).tap();
  await page.getByLabel('Search, or paste a YouTube link').fill(LIST);
  await page.getByRole('button', { name: 'Add all 6 lessons' }).tap();
  await page.goBack();
  await course(page).getByRole('button', { name: 'Start lesson 1' }).tap();
  await page.getByRole('region', { name: 'Watch' }).getByRole('button', { name: 'Done' }).tap();
  await expect(course(page).getByText('1 of 6 lessons done')).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: 'Settings' }).tap();
  await page.getByRole('button', { name: /^Backup/ }).tap();
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a backup' }).tap();
  const file = await waiting, path = await file.path();
  expect(file.suggestedFilename()).toMatch(/^chuno-backup-\d{4}-\d\d-\d\d\.json$/);
  const { readFileSync } = await import('node:fs');
  expect(readFileSync(path, 'utf8')).not.toContain('a-pretend-key');

  const other = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
  await youtube.serve(other);
  const laptop = await other.newPage();
  await laptop.goto(page.url());
  await setUp(laptop);
  await expect(card(laptop, first)).toBeVisible();
  await laptop.waitForTimeout(800); // the first update
  await laptop.getByRole('button', { name: 'Settings' }).tap();
  await laptop.getByRole('button', { name: /^Backup/ }).tap();
  const picker = laptop.waitForEvent('filechooser');
  await laptop.getByRole('button', { name: 'Restore a backup' }).tap();
  await (await picker).setFiles(path);
  await expect(laptop.getByText(/1 course, 1 finished video, 1 video in History and settings/)).toBeVisible();
  await expect(laptop.getByRole('button', { name: 'Restore', exact: true })).toBeInViewport({ ratio: 1 }); // seen without scrolling
  await laptop.screenshot({ path: 'test-results/look/backup-ask.png' });
  await laptop.getByRole('button', { name: 'Restore', exact: true }).tap();
  await expect(laptop.getByText(/^Restored\./)).toBeInViewport({ ratio: 1 });
  await laptop.screenshot({ path: 'test-results/look/backup-done.png' });
  await laptop.goBack();
  await laptop.goBack();
  await courses(laptop);
  await laptop.getByRole('region', { name: 'My courses' }).getByRole('button', { name: /Python.*1 of 6 lessons done/ }).tap();
  await course(laptop).getByRole('button', { name: 'Continue with lesson 2' }).tap();
  await expect(laptop.getByText('Lesson 2 of 6 in Python')).toBeVisible();
  await other.close();
});

/** A real finger: the browser decides itself whether it scrolls or drags. */
async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', points: { x: number; y: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  let at = { x: 0, y: 0 };
  return {
    down: async (x: number, y: number) => { at = { x, y }; await send('touchStart', [at]); },
    move: async (y: number) => { const from = at.y; for (let i = 1; i <= 8; i++) { at = { ...at, y: from + ((y - from) * i) / 8 }; await send('touchMove', [at]); await page.waitForTimeout(16); } },
    up: () => send('touchEnd', []),
    cancel: () => send('touchCancel', []),
  };
}
const order = (page: Page) => page.locator('.lessons.edit b').evaluateAll((l) => l.map((x) => Number(x.textContent!.slice(-2))));
const middle = async (page: Page, n: number) => { const r = (await page.locator('.grip').nth(n).boundingBox())!; return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };

test('lessons are dragged into a new order, which stays', async ({ page }) => {
  await setUp(page);
  await expect(card(page, first)).toBeVisible();
  await make(page, 'Python');
  await course(page).getByRole('button', { name: 'Add lessons' }).tap();
  await page.getByLabel('Search, or paste a YouTube link').fill(LIST);
  await page.getByRole('button', { name: 'Add all 6 lessons' }).tap();
  await page.goBack();
  await page.getByRole('button', { name: 'Edit' }).tap();
  await expect.poll(() => order(page)).toEqual([1, 2, 3, 4, 5, 6]);
  const f = await finger(page);
  let from = await middle(page, 4), to = await middle(page, 1);
  await f.down(from.x, from.y);
  await f.move(to.y);
  await page.screenshot({ path: 'test-results/look/drag-light.png' });
  await f.up();
  await expect.poll(() => order(page)).toEqual([1, 5, 2, 3, 4, 6]);
  // The other direction, past the end.
  from = await middle(page, 0); to = await middle(page, 5);
  await f.down(from.x, from.y);
  await f.move(to.y + 60);
  await f.up();
  await expect.poll(() => order(page)).toEqual([5, 2, 3, 4, 6, 1]);
  // A call or another interruption changes nothing.
  from = await middle(page, 0); to = await middle(page, 3);
  await f.down(from.x, from.y);
  await f.move(to.y);
  await f.cancel();
  await expect(page.locator('.dragging')).toHaveCount(0);
  expect(await order(page)).toEqual([5, 2, 3, 4, 6, 1]);
  // A tap on the handle shows the arrows.
  await page.locator('.grip').nth(1).tap();
  await page.getByRole('button', { name: /^Move up/ }).tap();
  await expect.poll(() => order(page)).toEqual([2, 5, 3, 4, 6, 1]);
  await page.getByRole('button', { name: 'Finish editing' }).tap();
  await page.reload();
  await courses(page);
  await page.getByRole('region', { name: 'My courses' }).getByRole('button', { name: /Python/ }).tap();
  await page.getByRole('button', { name: 'Edit' }).tap();
  expect(await order(page)).toEqual([2, 5, 3, 4, 6, 1]);
});
test('a long course scrolls by itself while dragging, and still scrolls by touching a title', async ({ page, youtube }) => {
  youtube.lessons = 40;
  await setUp(page);
  await expect(card(page, first)).toBeVisible();
  await make(page, 'Python');
  await course(page).getByRole('button', { name: 'Add lessons' }).tap();
  await page.getByLabel('Search, or paste a YouTube link').fill(LIST);
  await page.getByRole('button', { name: 'Add all 40 lessons' }).tap();
  await page.goBack();
  await page.getByRole('button', { name: 'Edit' }).tap();
  const scrolled = () => course(page).evaluate((s) => s.scrollTop);
  const f = await finger(page), from = await middle(page, 0);
  await f.down(from.x, from.y);
  await f.move(900);
  await expect.poll(scrolled, { timeout: 8000 }).toBeGreaterThan(1200);
  await f.up();
  const place = (await order(page)).indexOf(1);
  expect(place).toBeGreaterThan(20);
  const at = await scrolled();
  await f.down(120, 300);
  await f.move(700);
  await f.up();
  await expect.poll(scrolled).toBeLessThan(at - 200);
  expect((await order(page)).indexOf(1)).toBe(place);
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
        tidyLines: Math.max(...lines) < (innerWidth < 360 ? 38 : 20), // two on the narrowest phones
        iconsLevel: new Set(all.map((b) => Math.round(b.querySelector('svg')!.getBoundingClientRect().top))).size === 1,
        inside: boxes[0]!.left >= panel.left && boxes.at(-1)!.right <= panel.right + 0.5 && all.every((b) => b.scrollWidth <= b.clientWidth),
        large: boxes.every((b) => b.width >= 44 && b.height >= 44),
        sameEdges: Math.abs(Math.min(done.left, panel.left) - 20 - (document.querySelector('.watch .inner')!.getBoundingClientRect().left)) < 1,
      };
    });
    const good = { oneRow: true, tidyLines: true, iconsLevel: true, inside: true, large: true, sameEdges: true };
    expect(await look()).toEqual({ names: ['Save', 'Note', 'Add to course', 'Too hard', 'Not useful'], ...good });
    await page.locator('.acts').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `test-results/look/acts-${width}.png` });
    await page.getByRole('button', { name: 'Add to course' }).tap();
    await page.getByLabel('Name of the new course').fill('Python');
    await page.getByRole('button', { name: 'Create and add' }).tap();
    await page.getByRole('button', { name: 'Save', exact: true }).tap();
    expect(await look()).toEqual({ names: ['Saved', 'Note', 'In a course', 'Too hard', 'Not useful'], ...good });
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
