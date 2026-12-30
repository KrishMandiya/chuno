import { card, expect, main, openVideo, play, setUp, test } from './youtube';

const first = main('ai', 0)[0]!, watch = 'Watch';

test('a wrong Done is taken back a day later, and the step is as before', async ({ page }) => {
  await setUp(page);
  for (const id of main('ai', 0)) await card(page, id).getByRole('button', { name: 'Done' }).tap(); // the last one opens the next step
  await expect(page.getByRole('heading', { name: 'Understand AI is finished' })).toBeVisible();
  await page.getByRole('button', { name: 'Show Prompting' }).tap();
  await page.reload();
  await page.getByRole('button', { name: 'Saved' }).tap();
  await page.getByRole('button', { name: /^History/ }).tap();
  await page.getByRole('region', { name: 'History' }).locator(`[data-open="${first}"]`).tap();
  await page.getByRole('button', { name: 'Mark as not done' }).tap();
  await page.getByRole('button', { name: 'Go back to Understand AI' }).tap();
  await expect(page.getByRole('heading', { name: 'Understand AI' })).toBeVisible();
  await expect(page.getByText(/^3 of 4 main lessons done/)).toBeVisible();
  await expect(card(page, first)).toContainText('Main lesson');
  await page.reload();
  await expect(page.getByRole('button', { name: /^AI, step 1 of 7: Understand AI. 3 of 4/ })).toBeVisible();
});

test('a video of another teacher covers a main lesson', async ({ page }) => {
  await setUp(page);
  const ai = page.getByRole('navigation', { name: 'Subjects' }).getByRole('button', { name: 'AI', exact: true });
  await ai.tap();
  const other = page.locator('[data-card]').filter({ hasNotText: /Main lesson|From the next step/ }).filter({ hasText: 'What is generative AI' }).first();
  const id = await other.getAttribute('data-card', { timeout: 20_000 });
  await openVideo(page, id!);
  const region = page.getByRole('region', { name: watch });
  await region.getByRole('button', { name: 'Done', exact: true }).tap();
  await page.getByRole('button', { name: 'Use as lesson' }).tap();
  await page.locator(`[data-cover="${first}"]`).tap();
  await expect(page.getByText(/^It counts as/)).toBeVisible();
  await expect(card(page, first)).toHaveCount(0);
  await page.getByRole('button', { name: 'Show the lessons' }).tap();
  await expect(page.getByText(/^Covered by “What is generative AI/)).toBeVisible();
});

test('a plan of 30 minutes: part of a long lesson, and it is kept after a restart', async ({ page }) => {
  await setUp(page);
  await expect(card(page, first)).toBeVisible();
  await page.getByRole('button', { name: 'Plan today' }).tap();
  await page.getByRole('button', { name: '30 min', exact: true }).tap();
  await expect(page.getByText('30 min, until 30:00')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: "Today's plan, 0 of 1 done" }).tap();
  await page.getByRole('button', { name: 'Start' }).tap();
  await expect(page.getByRole('region', { name: watch })).toBeVisible();
  await page.waitForFunction((x) => (window as unknown as { player?: { id: string } }).player?.id === x, first);
  await play(page, 1801);
  await page.evaluate(() => (window as unknown as { player: { state(n: number): void } }).player.state(2));
  await expect(page.getByText('That was your part for today.')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'You did your plan' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Plan done' })).toBeVisible();
  await openVideo(page, first); // it can still go on
});
