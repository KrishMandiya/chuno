// Not part of the test run: npx playwright test --config e2e/manual.config.ts speed
import { expect, setUp, test } from './youtube';

test('speed with five subjects on a slow phone', async ({ page }) => {
  test.setTimeout(120_000);
  await setUp(page);
  await page.getByRole('button', { name: 'Your subjects' }).tap();
  for (const s of [/^Programming/, /^AI\/ML/, /^Business/]) await page.getByRole('checkbox', { name: s }).check();
  await page.getByRole('button', { name: 'Back to feed' }).tap();
  const count = () => page.evaluate(() => new Promise<number>((done) => { const r = indexedDB.open('focus-feed'); r.onsuccess = () => { const q = r.result.transaction('videos').objectStore('videos').count(); q.onsuccess = () => { r.result.close(); done(q.result); }; }; }));
  let before = -1;
  await expect.poll(async () => { const n = await count(); const same = n === before && n > 5000; before = n; return same; }, { timeout: 90_000, intervals: [2500] }).toBe(true);
  const slow = await page.context().newCDPSession(page);
  await slow.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const times: Record<string, number> = { videos: before };
  let t = Date.now();
  await page.reload();
  await page.locator('main [data-card]').first().waitFor();
  times.open = Date.now() - t;
  const nav = page.getByRole('navigation', { name: 'Subjects' });
  const tap = async (name: string, what: string) => {
    times[what] = await page.evaluate(async ([n]) => {
      const b = [...document.querySelectorAll<HTMLElement>('.top nav button')].find((x) => x.textContent === n)!;
      const s = performance.now(); b.click();
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
      return Math.round(performance.now() - s);
    }, [name]);
  };
  await tap('Programming', 'open Programming');
  await tap('AI/ML', 'open AI/ML');
  await tap('All', 'open All');
  times['press Done'] = await page.evaluate(async () => { const b = document.querySelector<HTMLElement>('main [data-card] .tick')!; const s = performance.now(); b.click(); await new Promise((r) => requestAnimationFrame(() => setTimeout(r))); return Math.round(performance.now() - s); });
  await expect(nav).toBeVisible();
  console.log(JSON.stringify(times));
});
