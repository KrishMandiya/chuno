import base from '../playwright.config';
export default { ...base, testDir: '.', testMatch: '*.manual.ts', timeout: 50_000, webServer: { ...base.webServer as object, command: 'npx vite preview --bypass-lock', cwd: '..' } };
