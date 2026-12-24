import type { Page } from '@playwright/test';
import { card, expect, main, openVideo, setUp, test } from './youtube';

const first = main('ai', 0)[0]!;
const ofTeacher = (page: Page) => page.locator('main [data-card^="other0"]');
async function check(page: Page, name: string) {
  const r = await page.evaluate(() => ({
    wide: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll<HTMLElement>('button, input:not([type=checkbox])')].filter((b) => !b.closest('[inert]') && b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent),
  }));
  expect(r, name).toEqual({ wide: 0, small: [] });
  await page.screenshot({ path: `test-results/look/${name}.png` });
}
for (const colorScheme of ['light', 'dark'] as const) {
  test(`a teacher found by searching is trusted, then hidden (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await setUp(page);
    await expect(card(page, first)).toBeVisible();
    await page.waitForTimeout(800); // the first update
    const menu = page.getByRole('navigation', { name: 'Menu' }), channel = page.getByRole('group', { name: 'This channel' });
    await menu.getByRole('button', { name: 'Search' }).tap();
    await page.getByLabel('Search videos').fill('sound design');
    await page.getByRole('button', { name: 'Search all of YouTube' }).tap();
    await page.locator('[data-open="searched001"]').tap();
    await page.screenshot({ path: `test-results/look/closed-${colorScheme}.png` });
    await page.getByRole('button', { name: 'Trust', exact: true }).tap();
    for (const width of [320, 412]) { // the name and the button share one line, and nothing is cut off
      await page.setViewportSize({ width, height: 915 });
      const r = await page.evaluate(() => { const [name, button] = ['.by b', '.by button'].map((q) => document.querySelector(q)!.getBoundingClientRect()); return { height: document.querySelector('.by')!.getBoundingClientRect().height, apart: button!.left - name!.right }; });
      expect(r.height).toBeLessThan(60);
      expect(r.apart).toBeGreaterThan(0);
    }
    await check(page, `trust-${colorScheme}`);
    await channel.getByRole('button', { name: 'AI', exact: true }).tap();
    await expect(page.getByRole('button', { name: 'Trusted', exact: true })).toBeVisible();
    await check(page, `trusted-${colorScheme}`);
    await page.setViewportSize({ width: 1000, height: 900 });
    await page.screenshot({ path: `test-results/look/laptop-${colorScheme}.png` });
    await page.setViewportSize({ width: 412, height: 915 });
    // Only Done has the main colour, so it is always clear what to press.
    expect(await page.evaluate(() => [...document.querySelectorAll('.watch .button.main')].map((b) => b.textContent).filter((t) => t !== 'Add to Explore'))).toEqual(['Done']);
    await page.goBack();
    await menu.getByRole('button', { name: 'Home' }).tap();
    await page.reload(); // the feed is made again when the app opens
    await page.getByRole('navigation', { name: 'Subjects' }).getByRole('button', { name: 'AI' }).tap();
    await expect(card(page, first)).toBeVisible();
    const findTeacher = () => expect.poll(async () => { await page.mouse.wheel(0, 9000); return ofTeacher(page).count(); }, { timeout: 12_000 }).toBeGreaterThan(0);
    await findTeacher();
    await page.evaluate(() => scrollTo(0, 0));

    await page.getByRole('button', { name: 'Settings' }).tap();
    await page.getByRole('button', { name: 'See all channels' }).scrollIntoViewIfNeeded();
    await check(page, `settings-channels-${colorScheme}`);
    await page.getByRole('button', { name: 'See all channels' }).tap();
    await expect(page.getByRole('button', { name: 'Remove: Another channel' })).toBeVisible();
    await check(page, `channels-${colorScheme}`);
    await page.goBack();
    await expect(page.getByRole('region', { name: 'Settings' })).toBeVisible();
    await page.goBack();
    await findTeacher(); // at the top, the end of an update can start the feed again
    const id = await ofTeacher(page).first().getAttribute('data-card');
    await openVideo(page, id!);
    await page.getByRole('button', { name: 'Trusted', exact: true }).tap();
    await channel.getByRole('button', { name: 'Hide channel' }).tap();
    await expect(page.getByRole('button', { name: 'Hidden', exact: true })).toBeVisible();
    await check(page, `hidden-${colorScheme}`);
    // The feed behind the video starts again at its top, and does not load itself to the end.
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    expect(await page.locator('main [data-card]').count()).toBeLessThan(40);
    await expect(page.getByRole('region', { name: 'Watch' })).toBeVisible(); // the open video stays
    await page.goBack();
    await expect(ofTeacher(page)).toHaveCount(0);
    await page.reload();
    await expect(card(page, first)).toHaveCount(0); // the same teacher made this lesson
    await expect(ofTeacher(page)).toHaveCount(0);
  });
}
