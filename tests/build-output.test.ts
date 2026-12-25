import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { APP } from '../app.config';

const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/'));
const read = (name: RegExp) => readFileSync(files.find((f) => name.test(f))!, 'utf8');
const page = read(/dist\/index\.html$/);

test('the security rule', () => {
  const rule = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(page)?.[1];
  expect(rule).toBe("default-src 'self'; script-src 'self' https://www.youtube.com; frame-src https://www.youtube.com https://www.youtube-nocookie.com; img-src 'self' https://i.ytimg.com data:; connect-src 'self' https://youtube.googleapis.com; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'");
  expect(page.indexOf('Content-Security-Policy')).toBeLessThan(page.indexOf('<script'));
});
test('the app name is in the title', () => expect(page).toContain(`<title>${APP.name}</title>`));
test('no script is written inside the page, because the security rule blocks it', () => expect(page).not.toMatch(/<script(?![^>]*\ssrc=)[^>]*>/));
test('the page tells YouTube which website it is', () => expect(page).toContain('content="strict-origin-when-cross-origin"'));
test('no file contains anything that looks like a key', () => {
  for (const f of files) expect(readFileSync(f, 'latin1').match(/AIza[\w-]{30,}/), f).toBeNull();
});
test('it can be installed', () => {
  const m = JSON.parse(read(/manifest\.webmanifest$/));
  expect(m).toMatchObject({ name: APP.name, short_name: APP.name, display: 'standalone', start_url: APP.path, scope: APP.path, theme_color: '#ffffff', background_color: '#ffffff' });
  expect(m.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes} ${i.purpose ?? 'any'}`)).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
  for (const i of m.icons) expect(files).toContain(`dist/${i.src}`);
});
test('only the app itself is kept for offline use, nothing from YouTube', () => {
  const worker = read(/dist\/sw\.js$/);
  expect(worker).toContain('index.html');
  expect(worker).not.toMatch(/ytimg|googleapis|youtube/);
});
