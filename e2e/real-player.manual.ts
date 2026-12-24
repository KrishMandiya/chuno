/* Not part of the normal tests: uses YouTube's real player and pictures, so it needs internet. Run: npx playwright test --config e2e/manual.config.ts */
import { expect, test } from '@playwright/test';
import { FakeYouTube, main, setUp } from './youtube';

test('the real player starts and continues under the security rule', async ({ page, context }) => {
  const blocked: string[] = [];
  page.on('console', (m) => { if (/Content Security Policy|Refused/.test(m.text())) blocked.push(m.text()); });
  const y = new FakeYouTube(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await context.route('https://youtube.googleapis.com/**', (r) => (r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: cors }) : r.fulfill({ json: y.answer(new URL(r.request().url())).body, headers: cors })));
  await setUp(page);
  const id = main('ai', 5)[0]!; // a lesson of one hour
  await page.getByRole('navigation', { name: 'Subjects' }).getByRole('button', { name: 'AI' }).tap();
  await page.getByRole('button', { name: 'See all steps' }).tap();
  await page.getByRole('button', { name: /Agents with code/ }).tap();
  const image = page.locator(`[data-card="${id}"] img`);
  await expect.poll(() => image.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(100);
  const open = async () => { await page.locator(`[data-card="${id}"] [data-open]`).first().tap(); return page.frameLocator('.player iframe'); };

  const frame = await open();
  await frame.locator('.ytp-large-play-button, .ytmCuedOverlayPlayButton, button[aria-label*="Play" i]').first().click();
  await expect.poll(() => frame.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 12_000 }).toBeGreaterThan(1);
  await frame.locator('video').evaluate((v: HTMLVideoElement) => { v.currentTime = 1200; });
  await expect.poll(() => frame.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(1199);
  await page.waitForTimeout(700);
  await page.goBack();
  await expect(page.getByRole('button', { name: /Continue watching/ })).toBeVisible();
  await open();
  await expect(page.getByText(/Continues from 20:0/)).toBeVisible();
  expect(await page.locator('.player iframe').getAttribute('src')).toMatch(/[?&]start=120\d/);
  expect(blocked).toEqual([]);
});
