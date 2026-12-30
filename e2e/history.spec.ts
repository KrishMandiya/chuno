import { card, expect, main, openVideo, play, playerTime, setUp, test } from './youtube';

test('a watched video is in History after a restart, and continues where it stopped', async ({ page }) => {
  await setUp(page);
  const id = main('ai', 0)[0]!;
  await openVideo(page, id);
  await play(page, 1500);
  await page.getByRole('button', { name: 'Back to feed' }).tap();
  await page.reload();
  await page.getByRole('button', { name: 'Saved' }).tap();
  await page.getByRole('button', { name: /^History/ }).tap();
  const history = page.getByRole('region', { name: 'History' });
  await expect(history.getByRole('heading', { name: 'Today' })).toBeVisible();
  await expect(history.getByText(/stopped at 25:00/)).toBeVisible();
  await history.locator(`[data-open="${id}"]`).tap();
  await expect(page.getByRole('region', { name: 'Watch' })).toBeVisible();
  await page.waitForFunction((x) => (window as unknown as { player?: { id: string } }).player?.id === x, id);
  expect(await playerTime(page)).toBe(1500);
  await page.goBack(); // the phone's own Back
  await expect(history.getByRole('heading', { name: 'Today' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Saved' })).toBeVisible();
});

test('files under a video open in a new window, and the app stays as it is', async ({ page, context }) => {
  await context.route('https://github.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<title>Files</title>' }));
  await setUp(page);
  await expect(card(page, main('ai', 0)[0]!).getByText('1 Jun 2026')).toBeVisible();
  await openVideo(page, main('ai', 0)[0]!);
  const files = page.getByRole('list', { name: 'Files and links' });
  await expect(files.getByRole('link')).toHaveCount(3);
  const opened = context.waitForEvent('page');
  await files.getByRole('link', { name: /^Code/ }).tap();
  const other = await opened;
  await expect(other).toHaveTitle('Files');
  expect(await other.evaluate(() => [window.opener === null, document.referrer])).toEqual([true, '']); // it learns nothing about the app
  await other.close();
  await expect(page.getByRole('region', { name: 'Watch' })).toBeVisible();
});
