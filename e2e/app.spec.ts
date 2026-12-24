import { card, expect, main, openVideo, play, playerTime, setUp, test } from './youtube';

const first = main('ai', 0)[0]!;

test('from setup to the first feed', async ({ page, youtube }) => {
  await setUp(page);
  await expect(card(page, first)).toBeVisible();
  await expect(page.getByRole('button', { name: /Content, step 1 of 6/ })).toBeVisible();
  expect(youtube.requests.join()).not.toContain('a-pretend-key');
});
test('finishing a step changes the feed', async ({ page }) => {
  await setUp(page);
  await page.getByRole('navigation', { name: 'Subjects' }).getByRole('button', { name: 'AI' }).tap();
  for (const id of main('ai', 0)) await card(page, id).getByRole('button', { name: 'Done' }).tap();
  await page.getByRole('dialog').getByRole('button', { name: 'Show Prompting' }).tap();
  await expect(page.getByRole('heading', { name: 'Prompting' })).toBeVisible();
  await expect(card(page, main('ai', 1)[0]!)).toBeVisible();
  await expect(card(page, first)).toHaveCount(0);
});
test('a video continues at 40:00 after going back', async ({ page }) => {
  await setUp(page);
  await openVideo(page, first);
  await play(page, 2400);
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Watch' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Continue watching.*20 min left/ })).toBeVisible();
  await openVideo(page, first);
  expect(await playerTime(page)).toBe(2400);
});
test('a video continues at 40:00 after the page was closed while playing', async ({ page }) => {
  await setUp(page);
  await openVideo(page, first);
  await play(page, 2400);
  await page.reload();
  await openVideo(page, first);
  expect(await playerTime(page)).toBe(2400);
  await expect(page.getByText(/Continues from 40:00/)).toBeVisible();
});
test('jumping to a topic, which stays the place to continue', async ({ page }) => {
  await setUp(page);
  await openVideo(page, first);
  await page.getByRole('list', { name: 'Topics in this video' }).getByRole('button', { name: /40:00 ?Practice/ }).tap();
  expect(await playerTime(page)).toBe(2400);
  await expect(page.getByRole('button', { name: /Practice/ })).toHaveAttribute('aria-current', 'true');
  await page.goBack();
  await expect(page.getByRole('button', { name: /Continue watching.*20 min left/ })).toBeVisible();
});
test('searching our channels, then all of YouTube', async ({ page, youtube }) => {
  await setUp(page);
  await expect(card(page, first)).toBeVisible();
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Search' }).tap();
  const search = page.getByRole('region', { name: 'Search' });
  await search.getByLabel('Search videos').fill('sound design');
  await expect(search.getByText(/^Sound design basics/).first()).toBeVisible();
  expect(youtube.searches).toEqual([]);
  await search.getByRole('button', { name: 'Search all of YouTube' }).tap();
  await expect(search.getByText('Found on YouTube 1')).toBeVisible();
  await expect(search.getByText(/99 searches left today/)).toBeVisible();
  expect(youtube.searches).toEqual(['sound design content creator']);
  await search.locator('[data-open="searched001"]').tap();
  await expect(page.getByRole('heading', { name: 'Found on YouTube 1' })).toBeVisible();
  await page.waitForFunction(() => (window as unknown as { player?: { id: string } }).player?.id === 'searched001');
  await play(page, 1200);
  await page.getByRole('button', { name: 'Back to search' }).tap();
  await expect(search.getByText('Found on YouTube 2')).toBeVisible();
  // The same search again, also after closing the app, is free.
  await page.reload();
  await expect(page.getByRole('button', { name: /Continue watching.*40 min left/ })).toBeVisible();
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Search' }).tap();
  await search.getByLabel('Search videos').fill('Sound design');
  await search.getByRole('button', { name: 'Search all of YouTube' }).tap();
  await expect(search.getByText('Found on YouTube 1')).toBeVisible();
  expect(youtube.searches).toHaveLength(1);
});
test('a topic from a search comes into Explore, and stays after closing the app', async ({ page, youtube }) => {
  await setUp(page);
  await expect(card(page, first)).toBeVisible();
  const menu = page.getByRole('navigation', { name: 'Menu' }), feeds = page.getByRole('group', { name: 'Feed' });
  await menu.getByRole('button', { name: 'Search' }).tap();
  await page.getByLabel('Search videos').fill('sound design');
  await page.getByRole('button', { name: 'Search all of YouTube' }).tap();
  await page.getByRole('button', { name: 'Add to Explore' }).tap();
  await expect(page.getByText('“sound design” is in Explore.')).toBeVisible();
  await menu.getByRole('button', { name: 'Home' }).tap();
  await expect(card(page, 'searched001')).toHaveCount(0); // never in My steps
  await feeds.getByRole('button', { name: 'Explore' }).tap();
  await expect(card(page, 'searched001')).toHaveCount(1);
  expect(youtube.searches).toHaveLength(1);
  await openVideo(page, 'searched001');
  await play(page, 600);
  await page.goBack();
  await expect(feeds.getByRole('button', { name: 'Explore' })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await feeds.getByRole('button', { name: 'Explore' }).tap();
  await expect(page.getByRole('button', { name: 'Remove sound design' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove sound design' }).tap();
  await expect(card(page, 'searched002')).toHaveCount(0);
});
test('a course, lesson by lesson, also after closing the app', async ({ page }) => {
  await setUp(page);
  await page.getByRole('group', { name: 'Feed' }).getByRole('button', { name: 'Courses' }).tap();
  await page.getByRole('button', { name: /Claude Code from zero/ }).tap();
  const course = page.getByRole('region', { name: 'Course', exact: true });
  await course.getByRole('button', { name: 'Start lesson 1' }).tap();
  await expect(page.getByText('Lesson 1 of 6 in Claude Code from zero')).toBeVisible();
  await page.getByRole('region', { name: 'Watch' }).getByRole('button', { name: 'Done' }).tap();
  await expect(course.getByText('1 of 6 lessons done')).toBeVisible();
  await course.getByRole('button', { name: 'Continue with lesson 2' }).tap();
  await expect(page.getByText('Lesson 2 of 6 in Claude Code from zero')).toBeVisible();
  await page.goBack();
  await expect(course.getByRole('button', { name: 'Continue with lesson 2' })).toBeVisible();
  await page.goBack();
  await expect(course).toHaveCount(0);
  await page.reload();
  await page.getByRole('group', { name: 'Feed' }).getByRole('button', { name: 'Courses' }).tap();
  await expect(page.getByRole('button', { name: /Claude Code from zero.*1 of 6 lessons done/ })).toBeVisible();
});
test('Shorts, one at a time', async ({ page }) => {
  await setUp(page);
  const info = () => page.evaluate(() => { const p = (window as unknown as { player: { id: string; playing: boolean } }).player; return { id: p.id, playing: p.playing }; });
  await expect.poll(() => page.locator('[data-card]').count()).toBeGreaterThan(8);
  await page.waitForTimeout(800); // the first update
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Shorts' }).tap();
  await expect(page.locator('.short-player')).toBeVisible();
  await expect.poll(async () => (await info()).playing).toBe(false);
  const first = await info();
  // Nothing of ours is on top of the player, and everything fits on the screen.
  const free = await page.evaluate(() => {
    const player = document.querySelector('.short-player')!.getBoundingClientRect(), menu = document.querySelector('.dock')!.getBoundingClientRect(), buttons = document.querySelector('.short-buttons')!.getBoundingClientRect();
    const on = document.elementFromPoint(player.left + player.width / 2, player.top + player.height / 2)!;
    return { covered: !on.closest('.short-player'), buttonsAboveMenu: buttons.bottom <= menu.top, below: buttons.top >= player.bottom, shape: Math.round((player.width / player.height) * 100) / 100 };
  });
  expect(free).toEqual({ covered: false, buttonsAboveMenu: true, below: true, shape: 0.56 });
  await page.getByRole('button', { name: 'Next' }).tap();
  await expect.poll(async () => (await info()).id).not.toBe(first.id);
  expect((await info()).playing).toBe(true);
});
test('without internet the app opens and the feed is there', async ({ page, context }) => {
  await setUp(page);
  await expect(card(page, first)).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => null));
  await page.reload(); // the first visit after installing is served by the app itself
  await expect(card(page, first)).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('You are offline')).toBeVisible();
  await expect(card(page, first)).toBeVisible();
});
test('a wrong key is explained during setup', async ({ page, youtube }) => {
  youtube.refuse = { status: 400, reason: 'API_KEY_INVALID' };
  await page.goto('');
  await page.getByRole('checkbox', { name: /I agree/ }).check();
  await page.getByRole('button', { name: 'Continue' }).tap();
  await page.getByLabel('Your YouTube key').fill('wrong');
  await page.getByRole('button', { name: 'Check my key' }).tap();
  await expect(page.getByText('Your YouTube key does not work')).toBeVisible();
});
test('when the limit is used up, the saved feed stays', async ({ page, youtube }) => {
  await setUp(page);
  await expect(card(page, first)).toBeVisible();
  await page.waitForTimeout(500);
  youtube.refuse = { status: 403, reason: 'quotaExceeded' };
  await page.clock.install({ time: Date.now() + 13 * 3_600_000 });
  await page.reload();
  await expect(page.getByText("Today's YouTube limit is used up")).toBeVisible();
  await expect(card(page, first)).toBeVisible();
});
test('Save, and find it again after a reload', async ({ page }) => {
  await setUp(page);
  await openVideo(page, first);
  await page.getByRole('button', { name: 'Save', exact: true }).tap();
  await page.getByRole('button', { name: 'Back to feed' }).tap();
  await page.reload();
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Saved' }).tap();
  await expect(page.getByRole('region', { name: 'Saved videos' }).locator(`[data-open="${first}"]`)).toBeVisible();
});
test('scrolling loads more, and Back returns to the same place', async ({ page }) => {
  await setUp(page);
  await expect(card(page, first)).toBeVisible();
  await expect.poll(() => page.locator('[data-card]').count()).toBeGreaterThan(8);
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 2500); await page.waitForTimeout(120); }
  await expect.poll(() => page.locator('[data-card]').count()).toBeGreaterThan(20);
  const at = await page.evaluate(() => scrollY);
  const seen = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-card]')].find((c) => c.getBoundingClientRect().top > 100)!.dataset.card!);
  await openVideo(page, seen);
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Watch' })).toHaveCount(0);
  expect(Math.abs((await page.evaluate(() => scrollY)) - at)).toBeLessThan(150);
});
for (const colorScheme of ['light', 'dark'] as const) {
  test(`every screen fits a phone, with large enough buttons (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    const check = async (name: string) => {
      const r = await page.evaluate(() => ({
        wide: document.documentElement.scrollWidth - innerWidth,
        small: [...document.querySelectorAll<HTMLElement>('button, summary, input:not([type=checkbox])')].filter((b) => !b.closest('[inert]') && b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent),
      }));
      expect(r, name).toEqual({ wide: 0, small: [] });
      await page.screenshot({ path: `test-results/look/${name}-${colorScheme}.png` });
    };
    await page.goto('');
    await check('setup');
    await setUp(page);
    await expect(card(page, first)).toBeVisible();
    await check('home');
    await page.getByRole('navigation', { name: 'Subjects' }).getByRole('button', { name: 'AI' }).tap();
    await check('ai');
    await page.getByRole('button', { name: 'See all steps' }).tap();
    await check('steps');
    await page.getByRole('button', { name: 'Close' }).tap();
    await openVideo(page, first);
    await check('watch');
    await page.getByRole('button', { name: 'Add to course' }).tap();
    await page.getByLabel('Name of the new course').fill('Python');
    await page.getByRole('button', { name: 'Create and add' }).tap();
    await expect(page.getByRole('checkbox', { name: /Python/ })).toBeChecked();
    await check('watch-course');
    await page.goBack();
    await page.getByRole('button', { name: 'Settings' }).tap();
    await check('settings');
    await page.goBack();
    await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Saved' }).tap();
    await check('saved');
    await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Search' }).tap();
    await check('search');
    await page.getByLabel('Search videos').fill('hooks for reels');
    await page.getByText(/Uses 1 of your/).scrollIntoViewIfNeeded();
    await check('search-ask');
    await page.getByRole('button', { name: 'Search all of YouTube' }).tap();
    await page.getByText('Found on YouTube 1').scrollIntoViewIfNeeded();
    await check('search-results');
    await page.getByRole('button', { name: 'Add to Explore' }).tap();
    await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Home' }).tap();
    await page.getByRole('group', { name: 'Feed' }).getByRole('button', { name: 'Explore' }).tap();
    await expect(page.getByRole('button', { name: /^Remove/ })).toBeVisible();
    await page.evaluate(() => scrollTo(0, 0));
    await check('explore');
    await page.getByRole('group', { name: 'Feed' }).getByRole('button', { name: 'Courses' }).tap();
    await expect(page.getByRole('button', { name: /Claude Code from zero/ })).toBeVisible();
    await check('courses');
    await page.getByRole('button', { name: /Claude Code from zero/ }).tap();
    await check('course');
    await page.goBack();
    await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Shorts' }).tap();
    await expect(page.locator('.short-player')).toBeVisible();
    await check('shorts');
  });
}
