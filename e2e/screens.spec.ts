import type { Page } from '@playwright/test';
import { addSubjects, broken, card, expect, main, test } from './youtube';

/**
 * Every screen, looked at as a person sees it. A tool can press a button through whatever lies on top of it, so these
 * checks ask what is painted, not what can be pressed.
 */
const problems = (page: Page) => page.evaluate(() => {
  type RGBA = [number, number, number, number];
  const rgba = (text: string): RGBA => { const [r = 0, g = 0, b = 0, a = 1] = text.match(/[\d.]+/g)!.map(Number); return [r, g, b, a]; };
  const light = ([r, g, b]: RGBA) => { const [x, y, z] = [r, g, b].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number]; return 0.2126 * x + 0.7152 * y + 0.0722 * z; };
  /** The colour behind some text. Null when it is a picture or half transparent. */
  const behind = (e: Element): RGBA | null => { for (let x: Element | null = e; x; x = x.parentElement) { const s = getComputedStyle(x), c = rgba(s.backgroundColor); if (s.backgroundImage !== 'none') return null; if (c[3] >= 0.99) return c; if (c[3] > 0) return null; } return null; };
  const isSeen = (e: Element) => (e as HTMLElement).checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && !e.closest('[inert]');
  const name = (e: Element) => `${e.tagName.toLowerCase()} “${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)}”`;
  const screens = [...document.querySelectorAll('.screen')].filter((s) => getComputedStyle(s).visibility !== 'hidden');
  const top = [...document.querySelectorAll('dialog[open]')].at(-1) ?? screens.find((s) => !s.hasAttribute('inert')) ?? document.querySelector('.setup, .base:not([inert])')!;
  const found = new Set<string>();

  // What is on top must be what a person can use.
  if (screens.length && screens.at(-1)!.hasAttribute('inert')) found.add(`${screens.at(-1)!.getAttribute('aria-label')} covers the screen that is in use`);
  if (top.scrollWidth > top.clientWidth || document.documentElement.scrollWidth > innerWidth) found.add('wider than the screen');
  for (const e of top.querySelectorAll('button, a, summary, input:not([type=file]), textarea')) {
    if (!isSeen(e) || e.closest('p, li > a, .description') || e.matches('.arrow')) continue; // links in a sentence, and arrows for a mouse
    const { width, height } = (e.closest('label') ?? e).getBoundingClientRect();
    if (e.scrollWidth > e.clientWidth + 1 && e.matches('button')) found.add(`its words do not fit in: ${name(e)}`);
    if (width < 43.5 || height < 43.5) found.add(`too small to tap, ${Math.round(width)} x ${Math.round(height)}: ${name(e)}`);
  }
  const texts = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
  for (let t = texts.nextNode(); t; t = texts.nextNode()) {
    const e = t.parentElement!, back = behind(e);
    if (!t.textContent!.trim() || !back || !isSeen(e) || e.closest('.player, :disabled')) continue;
    const s = getComputedStyle(e), size = parseFloat(s.fontSize), a = light(rgba(s.color)), b = light(back), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < (size >= 24 || (size >= 18.6 && Number(s.fontWeight) >= 700) ? 3 : 4.5)) found.add(`hard to read, ${ratio.toFixed(1)}: ${name(e)}`);
    if (size < 12.5) found.add(`too small to read: ${name(e)}`);
  }
  const green = [...top.querySelectorAll<HTMLButtonElement>('.button.main')].filter((e) => isSeen(e) && !e.disabled);
  if (green.length > 1) found.add(`${green.length} buttons in the main colour: ${green.map(name).join(', ')}`);
  return [...found];
});

for (const [width, height, colorScheme] of [[320, 640, 'light'], [412, 915, 'dark'], [1280, 800, 'light']] as const) {
  test(`every screen can be seen, read and tapped (${width} wide, ${colorScheme})`, async ({ page, youtube }) => {
    test.slow();
    page.setDefaultTimeout(8000); // a button that is not there is told at once
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width, height });
    const all: string[] = [];
    const look = async (screen: string) => {
      await page.waitForTimeout(150);
      await page.screenshot({ path: `test-results/look/all-${width}-${screen.replaceAll(' ', '-')}.png` });
      for (const p of [...await problems(page), ...(await broken(page)).filter((w) => !/^[\w-]{9,}$/.test(w) || !/\d/.test(w)).map((w) => `a word goes on in the next line: ${w}`)]) all.push(`${screen}: ${p}`);
    };
    const press = (name: string | RegExp) => page.getByRole('button', { name }).first().click();
    const inGroup = (role: 'group' | 'navigation', group: string, name: string) => page.getByRole(role, { name: group }).getByRole('button', { name, exact: true }).click();
    const visit = async (name: string | RegExp, screen: string) => { await press(name); await look(screen); await page.goBack(); await page.waitForTimeout(100); };

    await page.goto('');
    await look('setup privacy');
    await page.getByRole('checkbox', { name: /I agree/ }).check();
    await press('Continue');
    await press('Check my key');
    await look('setup key');
    await page.getByLabel('Your YouTube key').fill('a-pretend-key');
    await press('Check my key');
    for (const name of [/^AI Using/, /^Content/]) await page.getByRole('checkbox', { name }).check();
    await look('setup subjects');
    await press('Continue');
    await look('setup language');
    await press('Start');
    await expect(card(page, main('ai', 0)[0]!)).toBeVisible();
    await addSubjects(page);
    await look('home');
    await inGroup('navigation', 'Subjects', 'AI');
    await look('home of a subject');
    await press('Show the lessons');
    await look('lessons of a step');
    await press(/^Practice/);
    await look('practice');
    await press('Change the task for Understand AI');
    await look('practice change');
    await press('Cancel');
    await page.goBack();
    await press('See all steps');
    await look('steps');
    await press('Edit steps');
    await look('edit subject');
    await page.locator('.lessons.edit .open').first().click();
    await look('edit step');
    await press('Add lessons');
    await expect(page.getByRole('heading', { name: 'Add lessons' })).toBeVisible();
    await look('add lessons');
    await page.getByLabel('Search, or paste a YouTube link').fill('sound design');
    await look('add lessons typed');
    await page.goBack();
    await page.goBack();
    await visit('Change teachers', 'edit teachers');
    await press('Remove this subject');
    await look('remove subject');
    await press('Keep it');
    await page.goBack();

    await page.locator(`[data-open="${main('ai', 0)[0]!}"]`).first().click();
    await look('watch');
    await press('Show the full description');
    await page.locator('.description').scrollIntoViewIfNeeded();
    await look('watch description');
    await page.evaluate(() => (window as unknown as { player: { state(n: number): void; t: number } }).player.state(1));
    await page.evaluate(() => { const p = (window as unknown as { player: { state(n: number): void; t: number } }).player; p.t = 1500; p.state(2); });
    await press('Note');
    await look('write note');
    await page.getByLabel(/^Note at/).fill('Agents plan first, then use tools. Ask them to show every step.');
    await look('write note typed');
    await press('Save note');
    await look('watch with note');
    await press('Add to course');
    await page.getByRole('button', { name: 'Trust', exact: true }).click();
    await look('watch with panels');
    await page.getByRole('region', { name: 'Watch' }).getByRole('button', { name: 'Done', exact: true }).click();
    await look('what did you learn');
    await page.getByLabel('In one line').fill('An agent plans, uses tools and checks its own work');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await inGroup('group', 'Feed', 'Explore');
    await look('explore');
    await inGroup('group', 'Feed', 'Courses');
    await look('courses');
    await press('New course');
    await page.getByLabel('Name of the course').fill('Python');
    await look('new course');
    await press('Create course');
    await look('empty course');
    await page.goBack();
    for (const name of ['Shorts', 'Saved', 'Search']) { await inGroup('navigation', 'Menu', name); await look(name.toLowerCase()); }
    await inGroup('navigation', 'Menu', 'Home');
    await inGroup('group', 'Feed', 'My steps');
    for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Done', exact: true }).first().click();
    await inGroup('navigation', 'Menu', 'Saved');
    await press(/^History/);
    await look('history');
    await page.getByRole('region', { name: 'History' }).locator('[data-open]').first().click();
    await look('watch finished');
    await page.goBack();
    await press('Edit');
    await look('history edit');
    await press('Clear History');
    await look('clear history');
    await press('Keep it');
    await page.goBack();
    await press(/^Your week/);
    await look('week');
    await page.goBack();
    await press(/^Notes/);
    await look('notes');
    await press('Edit');
    await look('notes edit');
    await page.goBack();
    await page.clock.setFixedTime(Date.now() + 2 * 86_400_000);
    await page.reload(); // two days later
    await inGroup('navigation', 'Menu', 'Home');
    await look('home with revise');
    await press('Plan today');
    await look('plan time');
    await press('90 min');
    await look('plan');
    await page.goBack();
    await look('home with a plan');
    await press(/to revise/);
    await look('revise');
    await press('Show what I wrote');
    await look('revise open');
    await press('I remember');
    await look('revise end');
    await page.goBack();
    await inGroup('navigation', 'Menu', 'Search');
    await page.getByLabel('Search videos').fill('sound design');
    await look('search typed');
    await press('Search all of YouTube');
    await expect(page.getByRole('button', { name: 'Add to Explore' })).toBeVisible();
    await look('search found');
    await inGroup('navigation', 'Menu', 'Home');

    await press('Settings');
    await look('settings');
    for (const name of ['Language', 'Channels', 'Backup', 'YouTube key', 'Status', 'Limit Instagram and YouTube', 'Help someone start', 'Privacy']) await visit(new RegExp(`^${name}`), name);
    await press(/^Delete my data/);
    await press('Delete everything');
    await look('delete everything');
    await press('Keep my data');
    await page.goBack();
    youtube.refuse = { status: 400, reason: 'API_KEY_INVALID' };
    await press(/^Status/);
    await press('Check now');
    await expect(page.getByRole('heading', { name: 'Your YouTube key does not work' })).toBeVisible();
    await look('status with a problem');
    youtube.refuse = null;
    await page.goBack();
    await page.goBack();

    await press('Your subjects');
    await look('your subjects');
    await page.getByRole('button', { name: 'Edit Business' }).click();
    await press('Remove this subject');
    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    await press('Add a subject');
    await look('add subject');
    await page.getByLabel('What do you want to get better at?').fill('Photoshop');
    await press('Find teachers');
    await page.getByRole('checkbox', { name: /^Asha/ }).check();
    await look('own subject teachers');
    await press('Continue');
    await page.getByRole('radio', { name: /^My own/ }).check();
    await look('own subject steps');
    expect(all).toEqual([]);
  });
}
