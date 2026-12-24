import preact from '@preact/preset-vite';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { APP } from './app.config.ts';

/** The finished page may only load from itself and the YouTube addresses it needs. */
const SECURITY = [
  "default-src 'self'",
  "script-src 'self' https://www.youtube.com",
  'frame-src https://www.youtube.com',
  "img-src 'self' https://i.ytimg.com data:",
  "connect-src 'self' https://youtube.googleapis.com",
  "style-src 'self' 'unsafe-inline'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const appName = (): Plugin => ({ name: 'app-name', transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%APP_NAME%', APP.name) } });

const securityRule = (): Plugin => ({
  name: 'security-rule',
  apply: 'build', // the development server needs looser rules
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${SECURITY}" />`) },
});

export default defineConfig({
  base: APP.path,
  plugins: [
    preact(),
    appName(),
    securityRule(),
    VitePWA({
      registerType: 'prompt', // a new version waits until the app is closed, so it never reloads during a video
      injectRegister: 'script',
      manifest: {
        name: APP.name, short_name: APP.name, description: 'A video feed that follows your own learning steps',
        display: 'standalone', start_url: APP.path, scope: APP.path, theme_color: '#ffffff', background_color: '#ffffff',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{html,js,css,woff2,png}'], navigateFallback: `${APP.path}index.html` },
    }),
  ],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  test: {
    restoreMocks: true,
    projects: [ // only the screens need a pretend browser
      { extends: true, test: { name: 'rules', environment: 'node', include: ['tests/**/*.test.ts'], exclude: ['tests/build-output.test.ts'] } },
      { extends: true, test: { name: 'screens', environment: 'jsdom', include: ['tests/**/*.test.tsx'] } },
    ],
  },
});
