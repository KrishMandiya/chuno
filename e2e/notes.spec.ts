import { expect, main, openVideo, play, playerTime, setUp, test } from './youtube';

const DAY = 86_400_000;
const id = main('ai', 0)[0]!;

test('a note is written above the keyboard, stays after a restart, and leads back to its moment', async ({ page }) => {
  await setUp(page);
  await openVideo(page, id);
  await play(page, 754);
  await page.getByRole('button', { name: 'Note', exact: true }).tap();
  await page.setViewportSize({ width: 412, height: 560 }); // the keyboard
  const field = page.getByLabel('Note at 12:34');
  await expect(field).toBeFocused();
  for (const part of [field, page.getByRole('button', { name: 'Save note' }), page.locator('.player')]) await expect(part).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'test-results/look/keyboard-note.png' });
  await field.fill('Loops repeat code');
  await page.getByRole('button', { name: 'Save note' }).tap();
  await page.setViewportSize({ width: 412, height: 915 });
  await page.getByRole('button', { name: 'Back to feed' }).tap();
  await page.reload();
  await page.getByRole('button', { name: 'Saved' }).tap();
  await page.getByRole('button', { name: /^Notes/ }).tap();
  await page.getByRole('button', { name: /Loops repeat code/ }).tap();
  await page.waitForFunction((x) => (window as unknown as { player?: { id: string } }).player?.id === x, id);
  expect(await playerTime(page)).toBe(754);
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Notes' })).toBeVisible();
});

test('a lesson is asked for the next day, and again a week later', async ({ page }) => {
  const now = Date.now();
  await page.clock.setFixedTime(now);
  await setUp(page);
  await openVideo(page, id);
  await page.getByRole('region', { name: 'Watch' }).getByRole('button', { name: 'Done', exact: true }).tap();
  const line = page.getByLabel('In one line');
  await expect(page.getByRole('heading', { name: 'What did you learn?' })).toBeFocused(); // the keyboard waits for a tap
  await line.tap();
  await page.setViewportSize({ width: 412, height: 560 });
  for (const part of [line, page.getByRole('button', { name: 'Save', exact: true })]) await expect(part).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'test-results/look/keyboard-learned.png' });
  await line.fill('Agents use tools');
  await line.press('Enter');
  await page.setViewportSize({ width: 412, height: 915 });
  await expect(page.getByText(/asks you again tomorrow/)).toBeVisible();
  const row = page.getByRole('button', { name: '1 lesson to revise' });
  await expect(row).toHaveCount(0);
  for (const [day, says] of [[1, 'It comes back in 7 days.'], [8, 'It comes back in 30 days.'], [38, 'You know this one now. It does not come back.']] as const) {
    await page.clock.setFixedTime(now + day * DAY);
    await page.reload();
    await row.tap();
    await page.getByRole('button', { name: 'Show what I wrote' }).tap();
    await expect(page.getByText('Agents use tools')).toBeVisible();
    await page.getByRole('button', { name: 'I remember' }).tap();
    await expect(page.getByText(says)).toBeVisible();
    await page.getByRole('region', { name: 'Revise' }).getByRole('button', { name: 'Back to feed' }).last().tap();
    await expect(page.getByRole('region', { name: 'Revise' })).toHaveCount(0);
  }
});
