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

/** How much two colours differ, from 1 (the same) to 21. */
const contrast = (page: Page, a: string, b: string) => page.evaluate(([x, y]) => {
  const light = (q: string) => { const [r, g, b] = getComputedStyle(document.querySelector(q)!).backgroundColor.match(/\d+/g)!.map(Number).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const [hi, lo] = [light(x!), light(y!)].sort((p, q) => q - p) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}, [a, b]);

for (const colorScheme of ['light', 'dark'] as const) {
  test(`unfinished lessons can be seen in the progress bars (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await setUp(page);
    await expect(page.locator('.step-card').first()).toBeVisible();
    expect(await contrast(page, '.step-card .bars i', '.step-card')).toBeGreaterThan(1.5);
    await page.getByRole('navigation', { name: 'Subjects' }).getByRole('button', { name: 'AI' }).tap();
    expect(await contrast(page, '.panel.large .bars i', '.panel.large')).toBeGreaterThan(1.5);
  });
}
for (const width of [320, 360, 412]) {
  test(`with more subjects, part of the third card shows (${width} wide)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 });
    await setUp(page);
    await expect(page.locator('.step-card').first()).toBeVisible();
    await addSubjects(page);
    const third = (await page.locator('.step-card').nth(2).boundingBox())!;
    const shows = width - third.x;
    expect(shows).toBeGreaterThanOrEqual(28);
    expect(shows).toBeLessThan(third.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
}
