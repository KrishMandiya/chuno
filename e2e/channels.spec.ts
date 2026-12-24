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
    await page.getByRole('button', { name: 'Another channel', exact: true }).tap();
    await channel.getByRole('button', { name: 'AI', exact: true }).tap();
    for (const width of [360, 412]) { // each name stays on one line
      await page.setViewportSize({ width, height: 915 });
      for (const name of ['Trust channel', 'Hide channel']) expect((await channel.getByRole('button', { name }).boundingBox())!.height).toBeLessThan(56);
    }
    await check(page, `trust-${colorScheme}`);
    await channel.getByRole('button', { name: 'Trust channel' }).tap();
    await expect(channel.getByText(/You trust this channel for AI/)).toBeVisible();
    await check(page, `trusted-${colorScheme}`);
    await page.goBack();
    await menu.getByRole('button', { name: 'Home' }).tap();
    await page.reload(); // the feed is made again when the app opens
    await page.getByRole('navigation', { name: 'Subjects' }).getByRole('button', { name: 'AI' }).tap();
    await expect(card(page, first)).toBeVisible();
    await expect.poll(async () => { await page.mouse.wheel(0, 9000); return ofTeacher(page).count(); }, { timeout: 12_000 }).toBeGreaterThan(0);
    await page.evaluate(() => scrollTo(0, 0));

    await page.getByRole('button', { name: 'Settings' }).tap();
    await page.getByRole('button', { name: 'See all channels (20)' }).tap();
    await page.getByRole('button', { name: 'Remove: Another channel' }).scrollIntoViewIfNeeded();
    await check(page, `channels-${colorScheme}`);
    await page.goBack();
    const id = await ofTeacher(page).first().getAttribute('data-card');
    await openVideo(page, id!);
    await page.getByRole('button', { name: 'Another channel', exact: true }).tap();
    await channel.getByRole('button', { name: 'Hide channel' }).tap();
    await expect(channel.getByText(/This channel is hidden/)).toBeVisible();
    await expect(page.getByRole('region', { name: 'Watch' })).toBeVisible(); // the open video stays
    await page.goBack();
    await expect(ofTeacher(page)).toHaveCount(0);
    await page.reload();
    await expect(card(page, first)).toHaveCount(0); // the same teacher made this lesson
    await expect(ofTeacher(page)).toHaveCount(0);
  });
}
