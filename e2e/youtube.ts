import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import { CHANNELS } from '../src/catalog/channels';
import { subject } from '../src/catalog/subjects';
import type { ReadyId } from '../src/types';

/** What the pretend channels upload, by the first subject of the channel. */
const UPLOADS: Partial<Record<string, string[]>> = {
  programming: ['Python variables for beginners', 'Python loops explained', 'Python dictionaries in 10 minutes', 'Python classes step by step', 'Build a quiz game with Python', 'Binary search explained'],
  aiml: ['Standard deviation explained', 'Pandas for beginners', 'Logistic regression explained', 'How neural networks learn', 'Attention in transformers'],
  business: ['Business model explained', 'How to find startup ideas', 'How to price your work', 'Handling objections in sales', 'How to build a marketing funnel', 'How to hire your first employee'],
  communication: ['Spoken English for beginners', 'How to think in English', 'Voice modulation techniques', 'Active listening skills', 'How to start a speech', 'How to say no politely'],
};
const PHOTO = ['Photoshop for beginners: your first hour', 'Photoshop layers explained', 'Selections and masks in Photoshop', 'Text effects in Photoshop', 'Colour correction in Photoshop', 'Advanced retouching in Photoshop'];
const PHOTO_TEACHERS = ['Asha Designs', 'Pixel Path', 'Rohan Teaches Photo Editing Step by Step', 'Studio Notes', 'Learn With Meera', 'Edit Room'];
const TITLES = ['Prompting idea', 'n8n for beginners', 'Claude Code tip', 'What is generative AI', 'NotebookLM trick', 'How to start video editing', 'Premiere Pro timeline', 'Sound design basics', 'A better hook', 'How I write a script', 'Storytelling rule'];
/** What the pretend creators write under their videos. */
const ABOUT = 'In this lesson we build a small project, step by step.\n\n0:00 Welcome\n10:00 The main idea\n40:00 Practice\n\nCode used in this lesson: https://github.com/example/practice-files\n📝 Notes 👉 https://drive.google.com/file/d/1aBcD/view?usp=sharing\nWorksheet for the practice part, with answers for every single question at the end: https://bit.ly/practice-sheet\n\nInstagram: https://www.instagram.com/example\nUse code SAVE20 for my course: https://shop.example.com/course?with=a-very-long-address-that-does-not-fit-on-one-line-of-a-phone';
export const main = (s: ReadyId, step: number) => subject(s).steps[step]!.main;

export class FakeYouTube {
  requests: string[] = [];
  searches: string[] = [];
  /** How many lessons every playlist has. */
  lessons = 6;
  /** Searches find no videos. */
  nothing = false;
  /** Set to an error reason to make every request fail. */
  refuse: { status: number; reason: string } | null = null;
  /** Answers every request of this browser. */
  async serve(context: BrowserContext) {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    await context.route('https://youtube.googleapis.com/**', (r) => {
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      const { status, body } = this.answer(new URL(r.request().url()));
      return r.fulfill({ status, json: body, headers: cors });
    });
    await context.route('https://www.youtube.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: PLAYER }));
    await context.route('https://i.ytimg.com/**', (r) => r.fulfill({ contentType: 'image/gif', body: DOT }));
  }
  answer(url: URL) {
    this.requests.push(url.pathname + url.search);
    if (this.refuse) return { status: this.refuse.status, body: { error: { details: [{ reason: this.refuse.reason }], errors: [{ reason: this.refuse.reason }] } } };
    const p = url.searchParams, path = url.pathname.split('/').at(-1);
    if (path === 'search') {
      this.searches.push(p.get('q')!);
      if (this.nothing) return { status: 200, body: { items: [] } };
      if (/photoshop/i.test(p.get('q')!)) return { status: 200, body: { items: Array.from({ length: 14 }, (_, i) => ({ id: { videoId: `photo${i % 6}${String(i).padStart(5, '0')}` } })) } };
      return { status: 200, body: { items: ['searched001', 'searched002', 'searched003'].map((videoId) => ({ id: { videoId } })) } };
    }
    if (path === 'channels') return { status: 200, body: { items: p.get('id')!.split(',').map((id) => ({ id, contentDetails: { relatedPlaylists: { uploads: 'UU' + id.slice(2) } } })) } };
    if (path === 'playlistItems' && p.get('playlistId')!.startsWith('PL')) {
      const key = p.get('playlistId')!.slice(-6);
      return { status: 200, body: { items: Array.from({ length: this.lessons }, (_, i) => ({ contentDetails: { videoId: `${key}${String(i + 1).padStart(5, '0')}` } })) } };
    }
    if (path === 'playlistItems') {
      const page = Number(p.get('pageToken') ?? 0), key = p.get('playlistId')!.slice(2, 8);
      return { status: 200, body: { items: Array.from({ length: 50 }, (_, i) => { const videoId = `${key}${String(page * 50 + i).padStart(5, '0')}`; return { contentDetails: { videoId }, snippet: { title: key === 'photo3' && i % 3 ? 'My week' : this.details(videoId).snippet.title } }; }), nextPageToken: String(page + 1) } };
    }
    return { status: 200, body: { items: p.get('id')!.split(',').map((id) => this.details(id)) } };
  }
  private details(id: string) {
    const photo = /^photo(\d)(\d+)$/.exec(id);
    if (photo) { // lessons of 6 people who teach Photoshop
      const t = Number(photo[1]), k = Number(photo[2]);
      return { id, snippet: { title: `${PHOTO[(k + t) % PHOTO.length]} ${k}`, description: '', tags: [], channelId: `UCphoto${t}`, channelTitle: PHOTO_TEACHERS[t], publishedAt: '2026-06-01T00:00:00Z', liveBroadcastContent: 'none', ...(t % 2 ? {} : { defaultAudioLanguage: 'hi' }) }, contentDetails: { duration: 'PT12M' }, status: { privacyStatus: 'public', embeddable: true } };
    }
    const c = CHANNELS.find((x) => x.id.slice(2, 8) === id.slice(0, 6)), n = Number(id.slice(6)) || 0;
    return { id, snippet: { description: ABOUT, title: c ? `${(UPLOADS[c.subjects[0]!] ?? TITLES)[n % (UPLOADS[c.subjects[0]!] ?? TITLES).length]} ${n}` : id.startsWith('other0') ? `What is generative AI ${n}` : id.startsWith('searched') ? `Sound design: Found on YouTube ${id.at(-1)}` : `Lesson ${id}`, tags: [], channelId: c?.id ?? 'UCother', channelTitle: c?.name ?? 'Another channel', publishedAt: '2026-06-01T00:00:00Z', liveBroadcastContent: 'none' }, contentDetails: { duration: c && n % 10 === 9 ? 'PT40S' : 'PT1H0M0S' }, status: { privacyStatus: 'public', embeddable: true } };
  }
}

/** A pretend player that a test can control through window.player. */
const PLAYER = `window.YT = { Player: class { constructor(el, o) { this.o = o; this.t = o.playerVars.start; this.id = o.videoId; window.player = this; el.textContent = 'player'; }
  getCurrentTime() { return this.t; } get playing() { return this.o.playerVars.autoplay === 1; } seekTo(s) { this.t = s; } playVideo() { this.state(1); } destroy() {} state(n) { this.o.events.onStateChange({ data: n }); } } }; window.onYouTubeIframeAPIReady();`;
const DOT = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

export const test = base.extend<{ youtube: FakeYouTube; troubles: string[] }>({
  youtube: [async ({ context }, use) => {
    const y = new FakeYouTube();
    await y.serve(context);
    await use(y);
  }, { auto: true }],
  /** Every error in the console. Each test must end with none. */
  troubles: [async ({ page }, use) => {
    const list: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') list.push(m.text()); });
    page.on('pageerror', (e) => list.push(String(e)));
    await use(list);
    expect(list.filter((t) => !/Failed to load resource/.test(t))).toEqual([]);
  }, { auto: true }],
});
export { expect };

export async function setUp(page: Page) {
  await page.goto('');
  await page.getByRole('checkbox', { name: /I agree/ }).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Your YouTube key').fill('a-pretend-key');
  await page.getByRole('button', { name: 'Check my key' }).click();
  for (const name of [/^AI Using/, /^Content/]) await page.getByRole('checkbox', { name }).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
}
/** From the list of subjects. */
export async function addSubject(page: Page, name: string) {
  await page.getByRole('button', { name: 'Add a subject' }).click();
  await page.getByRole('button', { name: `Add ${name}`, exact: true }).click();
  await expect(page.getByRole('region', { name: 'Your subjects' }).getByRole('button', { name: `Edit ${name}`, exact: true })).toBeVisible();
}
/** Follows the other ready-made subjects, so that Home shows five. */
export async function addSubjects(page: Page) {
  await page.getByRole('button', { name: 'Your subjects' }).click();
  for (const name of ['Programming', 'AI/ML', 'Business']) await addSubject(page, name);
  await page.getByRole('button', { name: 'Back to feed' }).click();
  await expect(page.locator('.step-card')).toHaveCount(5);
  await page.evaluate(() => { document.querySelector('.top nav')!.scrollLeft = 0; });
}
export const card = (page: Page, id: string) => page.locator(`[data-card="${id}"]`);
export async function openVideo(page: Page, id: string) {
  // In a small row the card itself is the button.
  await page.locator(`[data-card="${id}"][data-open], [data-card="${id}"] [data-open]`).first().tap();
  await expect(page.getByRole('region', { name: 'Watch' })).toBeVisible();
  await page.waitForFunction((x) => (window as unknown as { player?: { id: string } }).player?.id === x, id);
}
interface Fake { t: number; state(n: number): void }
export const play = (page: Page, at: number) => page.evaluate((t) => { const p = (window as unknown as { player: Fake }).player; p.state(1); p.t = t; }, at);
export const playerTime = (page: Page) => page.evaluate(() => (window as unknown as { player: Fake }).player.t);
/** Words on a button that go on in the next line, such as "Und" and "o". */
export const broken = (page: Page) => page.evaluate(() => {
  const found: string[] = [];
  for (const b of document.querySelectorAll('button')) {
    if (!b.checkVisibility()) continue;
    const texts = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    for (let t = texts.nextNode(); t; t = texts.nextNode()) for (const m of t.textContent!.matchAll(/[^\s-]+/g)) {
      const r = document.createRange();
      r.setStart(t, m.index);
      r.setEnd(t, m.index + m[0].length);
      if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) found.push(m[0]);
    }
  }
  return found;
});
