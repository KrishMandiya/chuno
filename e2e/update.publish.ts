// Runs only when publishing (scripts/publish.mjs). The version that is online now is used for a while; then the new
// files arrive, as they do on a real phone. The first half presses the buttons of the online version, the rest the new ones.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import type { Page } from '@playwright/test';
import { addSubject, card, expect, main, openVideo, play, playerTime, setUp, test } from './youtube';

const PORT = 4174, PATH = '/chuno/';
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json' };
const online = (file: string) => execFileSync('git', ['show', `origin/gh-pages:${file}`], { maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
const built = (file: string) => readFileSync(`dist/${file}`);
let website = online;
const server = createServer((q, r) => {
  const file = new URL(q.url!, 'http://x').pathname.replace(PATH, '') || 'index.html';
  try { const body = website(file); r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain', 'cache-control': 'max-age=600' }).end(body); } // as GitHub Pages does
  catch { r.writeHead(404).end(); }
});
test.use({ baseURL: `http://localhost:${PORT}${PATH}` });
test.beforeAll(() => new Promise<void>((done) => { server.listen(PORT, done); }));
test.afterAll(() => { server.close(); server.closeAllConnections(); });

const version = (page: Page) => page.evaluate(() => document.querySelector<HTMLScriptElement>('script[type=module]')!.src.split('/').at(-1));
/** Everything a person made, straight from the browser's storage. */
const kept = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((done, no) => { const r = indexedDB.open('focus-feed'); r.onsuccess = () => done(r.result); r.onerror = () => no(r.error); });
  const all: Record<string, unknown[]> = {};
  for (const t of ['settings', 'paths', 'places', 'saved', 'removed', 'courses', 'topics', 'found', 'choices', 'subjects']) all[t] = await new Promise((done) => { const q = db.transaction(t).objectStore(t).getAll(); q.onsuccess = () => done(q.result); });
  const number = db.version;
  db.close();
  return { number, all };
});
const nav = (page: Page) => page.getByRole('navigation', { name: 'Subjects' });
const menu = (page: Page) => page.getByRole('navigation', { name: 'Menu' });
const feeds = (page: Page) => page.getByRole('group', { name: 'Feed' });

const same = () => { try { return online('sw.js').equals(built('sw.js')); } catch { return true; } };

test('everything made in the online version is still there after the update', async ({ page, context }) => {
  test.skip(same(), 'There is no other version online.');
  const [a, b, c, d] = main('ai', 0) as [string, string, string, string];
  await setUp(page);
  const old = await version(page);

  // Two lessons done, one half watched, one saved, one not useful.
  await nav(page).getByRole('button', { name: 'AI' }).tap();
  for (const id of [a, b]) await card(page, id).getByRole('button', { name: 'Done' }).tap();
  await openVideo(page, c);
  await play(page, 2400);
  await page.getByRole('button', { name: 'Save', exact: true }).tap();
  await page.goBack();
  await openVideo(page, d);
  await page.getByRole('button', { name: 'Not useful' }).tap();
  await expect(card(page, d)).toHaveCount(0);

  // A trusted teacher, a topic in Explore, a hidden channel.
  await menu(page).getByRole('button', { name: 'Search' }).tap();
  await page.getByLabel('Search videos').fill('sound design');
  await page.getByRole('button', { name: 'Search all of YouTube' }).tap();
  await page.getByRole('button', { name: 'Add to Explore' }).tap();
  await page.locator('[data-open="searched001"]').tap();
  await page.getByRole('button', { name: 'Trust', exact: true }).tap();
  await page.getByRole('group', { name: 'This channel' }).getByRole('button', { name: 'AI', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'Trusted', exact: true })).toBeVisible();
  await page.goBack();
  await menu(page).getByRole('button', { name: 'Home' }).tap();
  await page.getByRole('button', { name: 'Settings' }).tap();
  await page.getByRole('button', { name: 'See all channels' }).tap();
  await page.getByRole('button', { name: 'Hide: Tina Huang' }).tap();
  await page.goBack();
  await page.goBack();

  // An own course with one lesson done.
  await feeds(page).getByRole('button', { name: 'Courses' }).tap();
  await page.getByRole('button', { name: 'New course' }).tap();
  await page.getByLabel('Name of the course').fill('Python');
  await page.getByRole('button', { name: 'Create course' }).tap();
  const course = page.getByRole('region', { name: 'Course', exact: true });
  await course.getByRole('button', { name: 'Add lessons' }).tap();
  const add = page.getByRole('region', { name: 'Add lessons' });
  await add.getByLabel('Search, or paste a YouTube link').fill('https://youtube.com/playlist?list=PLu0W_9lII9agwh1XjRt242xIpHhPT2llg');
  await add.getByRole('button', { name: 'Add all 6 lessons' }).tap();
  await expect(add.getByText('All of them are in your course.')).toBeVisible();
  await page.goBack();
  await course.getByRole('button', { name: 'Start lesson 1' }).tap();
  await page.getByRole('region', { name: 'Watch' }).getByRole('button', { name: 'Done' }).tap();
  await expect(course.getByRole('button', { name: 'Continue with lesson 2' })).toBeVisible();
  await page.waitForTimeout(500);

  // The new files are online. Opening the app once more still shows the old version, which fetches the new one.
  website = built;
  await page.reload();
  await expect(nav(page)).toBeVisible();
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting), { timeout: 15_000 }).toBe(true);
  expect(await version(page)).toBe(old);
  await page.waitForTimeout(500);
  const before = await kept(page);
  for (const [table, rows] of Object.entries(before.all)) if (table !== 'subjects') expect(rows.length, table).toBeGreaterThan(0);

  // Closing it and opening it again starts the new version.
  await page.close();
  const now = await context.newPage(), troubles: string[] = [];
  now.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) troubles.push(m.text()); });
  now.on('pageerror', (e) => troubles.push(String(e)));
  await now.goto('');
  await expect(nav(now)).toBeVisible();
  expect(await version(now)).not.toBe(old);
  const after = await kept(now);
  expect(after.number).toBeGreaterThanOrEqual(before.number);
  expect(after.all).toEqual(before.all);
  await now.screenshot({ path: 'test-results/look/after-update.png' });

  // And it is used: progress, place, saved, trusted, hidden, topic and course.
  await expect(now.getByRole('button', { name: /AI, step 1 of 7/ })).toBeVisible();
  await nav(now).getByRole('button', { name: 'AI' }).tap();
  for (const id of [a, b, d]) await expect(card(now, id)).toHaveCount(0);
  await openVideo(now, c);
  expect(await playerTime(now)).toBe(2400);
  await now.goBack();
  await menu(now).getByRole('button', { name: 'Saved' }).tap();
  await expect(now.getByRole('region', { name: 'Saved videos' }).locator(`[data-open="${c}"]`)).toBeVisible();
  await menu(now).getByRole('button', { name: 'Home' }).tap();
  await feeds(now).getByRole('button', { name: 'Explore' }).tap();
  await expect(now.getByRole('button', { name: 'Remove sound design' })).toBeVisible();
  await feeds(now).getByRole('button', { name: 'Courses' }).tap();
  await expect(now.getByRole('region', { name: 'My courses' }).getByRole('button', { name: /Python.*1 of 6 lessons done/ })).toBeVisible();
  await now.getByRole('button', { name: 'Settings' }).tap();
  await now.getByRole('button', { name: 'See all channels' }).tap();
  await expect(now.getByRole('button', { name: 'Remove: Another channel' })).toBeVisible();
  await expect(now.getByRole('button', { name: /Tina Huang/ })).toHaveCount(1);
  await now.screenshot({ path: 'test-results/look/after-update-channels.png' });
  await now.goBack();
  await now.goBack();

  // The new subjects can be added, and the old progress stays.
  await now.getByRole('button', { name: 'Your subjects' }).tap();
  for (const name of ['Programming', 'Business', 'Communication']) await addSubject(now, name);
  await now.goBack();
  await feeds(now).getByRole('button', { name: 'My steps' }).tap();
  for (const [name, id] of [['Programming', 'programming'], ['Business', 'business'], ['Communication', 'communication']] as const) {
    await nav(now).getByRole('button', { name }).tap();
    await expect(card(now, main(id, 0)[0]!)).toBeVisible();
  }
  await now.screenshot({ path: 'test-results/look/after-update-subjects.png' });
  expect((await kept(now)).all.paths).toEqual(expect.arrayContaining(before.all.paths!));
  expect(troubles).toEqual([]);
});
