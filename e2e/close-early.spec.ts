import type { Locator, Page } from '@playwright/test';
import { card, expect, main, openVideo, setUp, test } from './youtube';

/** Presses a button and closes the page in the same moment, before the browser can do anything else. */
const pressAndClose = async (page: Page, button: Locator) => { await button.evaluate((b: HTMLElement) => { b.click(); location.reload(); }).catch(() => {}); await page.waitForLoadState('load'); };
const nav = (page: Page) => page.getByRole('navigation', { name: 'Subjects' });

test('a change is kept when the app is closed right after it', async ({ page }) => {
  await setUp(page);
  const lesson = main('ai', 0)[0]!;
  await expect(card(page, lesson)).toBeVisible();
  for (const name of ['Programming', 'Business', 'Communication']) {
    await page.getByRole('button', { name: 'Your subjects' }).tap();
    await page.getByRole('button', { name: 'Add a subject' }).tap();
    await pressAndClose(page, page.getByRole('button', { name: `Add ${name}`, exact: true }));
    await expect(nav(page).getByRole('button', { name, exact: true })).toBeVisible();
  }
  await expect(card(page, lesson)).toBeVisible();
  for (const wanted of ['Saved', 'Save']) { // saved, and then taken out again
    await openVideo(page, lesson);
    await pressAndClose(page, page.getByRole('region', { name: 'Watch' }).getByRole('button', { name: wanted === 'Saved' ? 'Save' : 'Saved', exact: true }));
    await openVideo(page, lesson);
    await expect(page.getByRole('region', { name: 'Watch' }).getByRole('button', { name: wanted, exact: true })).toBeVisible();
    await page.goBack();
  }
});
