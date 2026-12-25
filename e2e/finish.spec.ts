import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import type { Page } from '@playwright/test';
import { broken, card, expect, main, openVideo, setUp, test } from './youtube';

const look = (page: Page, name: string) => page.screenshot({ path: `test-results/look/${name}.png` });
const wide = (page: Page) => page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('.screen')].map((s) => s.scrollWidth - s.clientWidth)));
const toMore = async (page: Page, name: string) => {
  await page.getByRole('button', { name: 'Settings' }).tap();
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).tap();
  await expect(page.getByRole('region', { name })).toBeVisible();
};

for (const [width, colorScheme] of [[320, 'light'], [412, 'dark']] as const) {
  test(`Status, both guides, Privacy and Delete fit on a phone (${width} wide)`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width, height: 860 });
    await setUp(page);
    await expect(card(page, main('ai', 0)[0]!)).toBeVisible();
    await look(page, `finish-home-${width}`);
    await page.getByRole('button', { name: 'Settings' }).tap();
    await expect(page.getByRole('region', { name: 'Settings' })).toBeVisible();
    await page.waitForTimeout(300);
    await look(page, `finish-settings-${width}`);
    expect(await wide(page)).toBe(0);
    expect(await broken(page)).toEqual([]);
    // One look is enough: hardly more than one phone screen.
    expect(await page.evaluate(() => document.querySelector('.screen')!.scrollHeight)).toBeLessThan(1000 + (width < 360 ? 40 : 0));
    for (const name of ['Language', 'YouTube key', 'Backup', 'Status', 'Limit Instagram and YouTube', 'Help someone start', 'Privacy', 'Delete my data']) {
      await page.getByRole('button', { name: new RegExp(`^${name}`) }).tap();
      const screen = page.getByRole('region', { name });
      await expect(screen.getByRole('heading', { name, level: 1 })).toBeVisible();
      if (name === 'Status') await expect(screen.getByRole('heading', { name: 'Everything works' })).toBeVisible({ timeout: 20_000 });
      await page.screenshot({ path: `test-results/look/finish-${name.split(' ')[0]!.toLowerCase()}-${width}.png` });
      expect(await wide(page), name).toBe(0);
      expect(await broken(page), name).toEqual([]);
      await page.goBack();
      await expect(screen).toBeHidden();
    }
  });
}

test('Delete my data leaves nothing in the browser, and the app starts from the beginning', async ({ page }) => {
  await setUp(page);
  await openVideo(page, main('ai', 0)[0]!);
  await page.getByRole('button', { name: 'Save', exact: true }).tap();
  await page.goBack();
  await toMore(page, 'Delete my data');
  await page.getByRole('button', { name: 'Delete everything' }).tap();
  await look(page, 'finish-delete-ask');
  await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).tap();
  await expect(page.getByRole('heading', { name: 'Before you start' })).toBeVisible();
  const left = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((done) => { const r = indexedDB.open('focus-feed'); r.onsuccess = () => done(r.result); });
    let rows = 0;
    for (const t of db.objectStoreNames) rows += await new Promise<number>((done) => { const q = db.transaction(t).objectStore(t).count(); q.onsuccess = () => done(q.result); });
    db.close();
    return { rows, quick: localStorage.length };
  });
  expect(left).toEqual({ rows: 0, quick: 0 });
});

test('after 20 minutes of scrolling the reminder comes, and one tap starts the lesson', async ({ page }) => {
  await page.clock.install();
  await setUp(page);
  await expect(card(page, main('ai', 0)[0]!)).toBeVisible();
  for (let i = 0; i < 45 && !(await page.getByRole('dialog').isVisible()); i++) {
    await page.clock.fastForward(30_000);
    await page.evaluate((y) => window.scrollTo(0, y), i % 2 ? 300 : 700);
    await page.waitForTimeout(40);
  }
  await expect(page.getByRole('heading', { name: 'Pick one and start?' })).toBeVisible();
  await look(page, 'finish-remind');
  await page.getByRole('button', { name: 'Start this lesson' }).tap();
  await expect(page.getByRole('region', { name: 'Watch' })).toBeVisible();
});

test("the player is never smaller than YouTube allows, and nothing cuts its corners", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await setUp(page);
  await openVideo(page, main('ai', 0)[0]!);
  const size = async () => { const b = (await page.locator('.player').boundingBox())!; return [b.width, b.height]; };
  for (const side of await size()) expect(side).toBeGreaterThanOrEqual(200);
  await page.goBack();
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Shorts' }).tap();
  await expect(page.locator('.short-player')).toBeVisible();
  for (const side of await size()) expect(side).toBeGreaterThanOrEqual(200);
  expect(await page.locator('.short-player').evaluate((e) => getComputedStyle(e).borderRadius)).toBe('0px');
  await look(page, 'finish-shorts-small');
});

test.describe('a newer version of the app', () => {
  const PORT = 4175, TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json' };
  let newer = false;
  const server = createServer((q, r) => {
    const file = new URL(q.url!, 'http://x').pathname.replace('/chuno/', '') || 'index.html';
    try {
      const body = readFileSync(`dist/${file}`);
      r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain' }).end(file === 'sw.js' && newer ? `${body}\n// a newer version` : body);
    } catch { r.writeHead(404).end(); }
  });
  test.use({ baseURL: `http://localhost:${PORT}/chuno/` });
  test.beforeAll(() => new Promise<void>((done) => { server.listen(PORT, done); }));
  test.afterAll(() => { server.close(); server.closeAllConnections(); });

  // Starting it is tried in a Chrome without this tool: tests/new-version.test.ts
  test('is found when Settings is opened, and offered in Status', async ({ page }) => {
    await setUp(page);
    await page.waitForFunction(() => navigator.serviceWorker.ready.then((r) => r.active?.state === 'activated'));
    await toMore(page, 'Status');
    await expect(page.getByRole('heading', { name: 'Everything works' })).toBeVisible();
    const start = page.getByRole('button', { name: 'Start the new version' });
    await expect(start).toHaveCount(0);
    await page.goBack();
    await page.goBack();
    newer = true;
    await toMore(page, 'Status');
    await expect(start).toBeVisible();
    await look(page, 'finish-new-version');
    await page.goBack();
    await expect(page.getByRole('button', { name: /^Status New version/ })).toBeVisible();
  });
});
