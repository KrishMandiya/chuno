import type { Page } from '@playwright/test';
import { addSubjects, card, expect, main, setUp, test } from './youtube';

// A laptop with a mouse. Nothing can be swiped here.
test.use({ isMobile: false, hasTouch: false, viewport: { width: 690, height: 915 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36' });

const nav = (page: Page) => page.getByRole('navigation', { name: 'Subjects' });
const arrow = (page: Page, row: string, way: 'back' | 'on') => page.locator(`.sideways:has(${row}) .arrow.to-${way}`);
const inView = (page: Page, row: string, last: string) => page.evaluate(([r, l]) => { const a = document.querySelector(r!)!.getBoundingClientRect(), b = [...document.querySelectorAll(l!)].at(-1)!.getBoundingClientRect(); return b.right <= a.right + 1 && b.left >= a.left - 1; }, [row, last]);

test('all five subjects can be reached with a mouse', async ({ page }) => {
  await setUp(page);
  await expect(card(page, main('ai', 0)[0]!)).toBeVisible();
  await expect(arrow(page, '.steps-row', 'on')).toBeHidden(); // two cards fit
  await addSubjects(page);
  const cards = '.steps-row .step-card', names = '.top nav button';
  await page.screenshot({ path: 'test-results/look/laptop-row.png' });
  for (const [row, last] of [['.steps-row', cards], ['nav[aria-label=Subjects]', names]] as const) {
    expect(await inView(page, row, last), row).toBe(false);
    await expect(arrow(page, row, 'back')).toBeHidden(); // it is at the start
    for (let i = 0; i < 4 && await arrow(page, row, 'on').isVisible(); i++) { await arrow(page, row, 'on').click(); await page.waitForTimeout(450); }
    await expect.poll(() => inView(page, row, last), row).toBe(true);
    await expect(arrow(page, row, 'on')).toBeHidden();
    await expect(arrow(page, row, 'back')).toBeVisible();
  }
  await page.screenshot({ path: 'test-results/look/laptop-row-end.png' });
  await page.locator(cards).last().click();
  await expect(nav(page).getByRole('button', { name: 'Business' })).toHaveAttribute('aria-pressed', 'true');
});

test('the cards can be dragged with a mouse, and dragging opens nothing', async ({ page }) => {
  await setUp(page);
  await addSubjects(page);
  const box = (await page.locator('.step-card').nth(1).boundingBox())!, at = () => page.evaluate(() => document.querySelector('.steps-row')!.scrollLeft);
  await page.mouse.move(box.x + 60, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x - 140, box.y + 42, { steps: 6 });
  await page.mouse.up();
  expect(await at()).toBeGreaterThan(100);
  await expect(nav(page).getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // A click still opens a subject.
  await page.locator('.step-card').nth(3).click();
  await expect(nav(page).getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('Your subjects is always in view, also with five names', async ({ page }) => {
  await setUp(page);
  await addSubjects(page);
  for (const width of [320, 412, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const box = (await page.getByRole('button', { name: 'Your subjects' }).boundingBox())!;
    expect(box.x + box.width, String(width)).toBeLessThanOrEqual(width);
    expect(box.x, String(width)).toBeGreaterThan(0);
  }
});
