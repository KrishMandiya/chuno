import preact from '@preact/preset-vite';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const BASE = '/focus-feed/';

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

const securityRule = (): Plugin => ({
  name: 'security-rule',
  apply: 'build', // the development server needs looser rules
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${SECURITY}" />`) },
});

export default defineConfig({
  base: BASE,
  plugins: [
    preact(),
    securityRule(),
    VitePWA({
      registerType: 'prompt', // a new version waits until the app is closed, so it never reloads during a video
      injectRegister: 'script',
      manifest: {
        name: 'Focus Feed', short_name: 'Focus Feed', description: 'A video feed that follows your own learning steps',
        display: 'standalone', start_url: BASE, scope: BASE, theme_color: '#ffffff', background_color: '#ffffff',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{html,js,css,woff2,png}'], navigateFallback: `${BASE}index.html` },
    }),
  ],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  test: { environment: 'jsdom', include: ['tests/**/*.test.{ts,tsx}'], exclude: ['tests/build-output.test.ts'], restoreMocks: true },
});
