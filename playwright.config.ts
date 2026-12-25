import { defineConfig } from '@playwright/test';
import { APP } from './app.config';

const address = `http://localhost:4173${APP.path}`;
/** Set by scripts/publish.mjs: the app is already built, and updating from the online version is tried as well. */
const publishing = !!process.env.PUBLISHING;

/** Whole-app tests at phone size, against the finished files, with a pretend YouTube. */
export default defineConfig({
  testDir: 'e2e',
  testMatch: publishing ? ['*.spec.ts', '*.publish.ts'] : '*.spec.ts',
  fullyParallel: true,
  workers: 5,
  // Some tests wait for the first look at all channels. Alone that takes 3 seconds, next to four others more than 6.
  timeout: 45_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  use: { baseURL: address, channel: 'chrome', viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36' },
  webServer: { command: `${publishing ? '' : 'npm run build && '}npx vite preview --bypass-lock`, url: address, reuseExistingServer: false, timeout: 60_000 },
});
