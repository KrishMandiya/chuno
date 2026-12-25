import type { Page } from '@playwright/test';
import { expect, setUp, test } from './youtube';

/* A backup made by somebody else must never lock a person out of the app. */
const open = async (page: Page) => {
  await page.getByRole('button', { name: 'Settings' }).tap();
  await page.getByRole('region', { name: 'Settings' }).getByRole('button', { name: /^Backup/ }).tap();
};
async function restore(page: Page, file: object) {
  await open(page);
  await page.getByLabel('Choose a backup file').setInputFiles({ name: 'chuno-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'chuno', version: 1, ...file })) });
  const ask = page.getByRole('group', { name: 'Restore this backup' });
  await expect(ask).toBeVisible();
  await ask.getByRole('button', { name: 'Restore', exact: true }).tap();
  await expect(page.getByText(/^Restored\./)).toBeVisible();
}
/** Closed and opened again, Home is there and can be used. */
async function opensAgain(page: Page) {
  await page.goto('about:blank');
  const start = Date.now();
  await page.goto('/chuno/');
  await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible();
  await page.getByRole('button', { name: 'Settings' }).tap();
  await expect(page.getByRole('region', { name: 'Settings' })).toBeVisible();
  return Date.now() - start;
}
const ids = (n: number, from = 0) => Array.from({ length: n }, (_, i) => `z${String(from + i).padStart(10, '0')}`);

test('a step called Constructor: the app opens, also after its videos were found', async ({ page }) => {
  await setUp(page);
  await restore(page, { mine: [{ id: 'my-1', name: 'Photoshop', teachers: [], steps: ['Photoshop layers', 'Constructor', '__proto__'], madeAt: 1 }], settings: { subjects: ['my-1'] } });
  await page.getByRole('button', { name: 'Back to Settings' }).tap();
  await page.getByRole('button', { name: 'Back to feed' }).tap();
  await expect(page.locator('main [data-card]').first()).toBeVisible(); // the app searched for the step
  await opensAgain(page);
});
test('a file full of endless lists: the app opens quickly, and few requests are used', async ({ page, youtube }) => {
  await setUp(page);
  await expect(page.locator('main [data-card]').first()).toBeVisible();
  const channel = (i: number) => ({ id: `UCz${i}`, choice: 'trusted', subjects: ['ai'], lang: 'english', at: 1 });
  const many = ids(60_000);
  await restore(page, {
    edits: [{ id: 'ai', steps: [{ id: 'understand', main: many }, { id: 'new-9999999999999999', name: 'Mine', more: many }], without: Array.from({ length: 20_000 }, (_, i) => `UCw${i}`) }],
    paths: [{ subject: 'ai', stepId: 'understand', done: ids(60_000, 1), easy: false }], channels: Array.from({ length: 5000 }, (_, i) => channel(i)),
    courses: Array.from({ length: 3000 }, (_, i) => ({ id: `own-${i}`, name: `Course ${i}`, ids: i ? [] : many, madeAt: 1e300 })),
  });
  youtube.requests = [];
  expect(await opensAgain(page)).toBeLessThan(10_000);
  await page.waitForTimeout(2000);
  expect(youtube.requests.length).toBeLessThan(400); // of 10,000 a day
});
test('Delete my data also empties a second window', async ({ page, context }) => {
  await setUp(page);
  await expect(page.locator('main [data-card]').first()).toBeVisible();
  const other = await context.newPage();
  await other.goto('/chuno/');
  await other.locator('main [data-open]').first().tap();
  await expect(other.getByRole('region', { name: 'Watch' })).toBeVisible();
  await other.evaluate(() => { (window as unknown as { player: { t: number } }).player.t = 300; });
  await page.bringToFront();
  await page.getByRole('button', { name: 'Settings' }).tap();
  await page.getByRole('region', { name: 'Settings' }).getByRole('button', { name: /^Delete my data/ }).tap();
  await page.getByRole('button', { name: 'Delete everything' }).tap();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).tap();
  await expect(page.getByRole('checkbox', { name: /I agree/ })).toBeVisible();
  await expect(other.getByRole('checkbox', { name: /I agree/ })).toBeVisible();
  await other.close({ runBeforeUnload: true });
  expect(await page.evaluate(() => localStorage.getItem('focus-feed.place'))).toBeNull();
});
