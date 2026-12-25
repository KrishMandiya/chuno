import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { expect, test } from 'vitest';

// "Start the new version" in a Chrome that no test tool is attached to: a tool holds on to every new service worker,
// and then the page can hang in a way that never happens to a person. The page presses the buttons by itself and tells the server.
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json' };
const VISIT = `(async () => {
  const say = (x) => fetch('/report?' + encodeURIComponent(x));
  const wait = async (f) => { for (;;) { const x = await f(); if (x) return x; await new Promise((r) => setTimeout(r, 50)); } };
  const button = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.startsWith(t) || b.getAttribute('aria-label') === t);
  const worker = async () => navigator.serviceWorker.getRegistration();
  if (!sessionStorage.step) {
    await wait(() => document.querySelector('.setup'));
    const db = await new Promise((r) => { const q = indexedDB.open('focus-feed'); q.onsuccess = () => r(q.result); });
    await new Promise((r) => { const t = db.transaction('settings', 'readwrite'); t.objectStore('settings').put({ key: 'x', privacyAt: 1, subjects: ['ai'], langs: ['english'] }, 'all'); t.oncomplete = r; });
    db.close();
    await wait(async () => (await worker())?.active?.state === 'activated');
    sessionStorage.step = 'use'; location.reload();
  } else if (sessionStorage.step === 'use') {
    await wait(() => navigator.serviceWorker.controller);
    (await wait(() => button('Settings'))).click();
    await say('newer');
    (await wait(() => button('Status'))).click();
    const start = await wait(() => button('Start the new version'));
    sessionStorage.step = 'started'; start.click();
  } else {
    await wait(() => button('Settings')); // the settings are still there, so this is not the setup
    await wait(async () => (await worker()).active?.state === 'activated');
    await say('done, waiting: ' + ((await worker()).waiting?.state ?? 'nothing'));
  }
})()`;

async function visit(): Promise<string> {
  let newer = false, last = 'the page never spoke', tell = (_: string) => {};
  const told = new Promise<string>((done) => { tell = done; });
  const server = createServer((q, r) => {
    const { pathname, search } = new URL(q.url!, 'http://x');
    if (pathname === '/report') {
      last = decodeURIComponent(search.slice(1));
      if (last === 'newer') newer = true; else tell(last);
      return void r.writeHead(204).end();
    }
    const file = pathname.replace('/chuno/', '') || 'index.html';
    if (file === 'visit.js') return void r.writeHead(200, { 'content-type': 'text/javascript' }).end(VISIT);
    try {
      let body: string | Buffer = readFileSync(join('dist', file));
      if (file === 'index.html') body = String(body).replace('</body>', '<script src="/chuno/visit.js"></script></body>');
      if (file === 'sw.js' && newer) body = `${body}\n// a newer version`;
      r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain' }).end(body);
    } catch { r.writeHead(404).end(); }
  });
  await new Promise<void>((done) => { server.listen(0, done); });
  const profile = mkdtempSync(join(tmpdir(), 'chuno-visit-'));
  const chrome = spawn(CHROME!, ['--headless=new', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost', `http://localhost:${(server.address() as AddressInfo).port}/chuno/`], { stdio: 'ignore' });
  try {
    return await Promise.race([told, new Promise<string>((done) => { setTimeout(() => done(`nothing more after: ${last}`), 30_000); })]);
  } finally {
    if (process.platform === 'win32') { try { execFileSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* it is closed already */ } } else chrome.kill();
    server.close();
    server.closeAllConnections();
    await new Promise((done) => { setTimeout(done, 300); });
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch { /* the system cleans its own folder */ }
  }
}

test.skipIf(!CHROME)('Status starts a newer version, and what was saved is still there', async () => {
  expect(await Promise.all([visit(), visit(), visit()])).toEqual(Array(3).fill('done, waiting: nothing'));
}, 45_000);
