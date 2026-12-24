import type { Page } from '@playwright/test';
import { card, expect, main, setUp, test } from './youtube';

const MORE = [['AI/ML engineering', 'Foundations'], ['Programming', 'Python for complete beginners'], ['Business', 'Selling']];
/** The app has two subjects today. This copies a card, to see how Home looks with five. */
const addSubjects = (page: Page) => page.evaluate((more) => {
  const list = document.querySelector('[data-steps]')!;
  for (const [subject, step] of more) {
    const copy = list.lastElementChild!.cloneNode(true) as HTMLElement;
    copy.querySelector('[data-subject]')!.textContent = subject!;
    copy.querySelector('b')!.textContent = step!;
    list.append(copy);
  }
}, MORE);
const firstVideo = (page: Page) => card(page, main('ai', 0)[0]!).evaluate((c) => c.getBoundingClientRect().top + scrollY);

test('more subjects do not push the videos down', async ({ page }) => {
  await setUp(page);
  await expect(card(page, main('ai', 0)[0]!)).toBeVisible();
  const two = await firstVideo(page);
  await page.screenshot({ path: 'test-results/look/steps-2.png' });
  await addSubjects(page);
  const five = await firstVideo(page);
  await page.screenshot({ path: 'test-results/look/steps-5.png' });
  expect(five - two).toBeLessThan(25); // one more line of text at most
  expect(two).toBeLessThan(260);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  // The last subject can be reached by swiping.
  const last = page.locator('[data-steps] > *').last();
  await last.scrollIntoViewIfNeeded();
  const box = (await last.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(412);
  await page.screenshot({ path: 'test-results/look/steps-5-swiped.png' });
});
