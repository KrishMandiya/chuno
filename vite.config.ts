import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/focus-feed/',
  plugins: [preact()],
  server: { port: 5173, strictPort: true },
  test: { environment: 'jsdom', include: ['tests/**/*.test.{ts,tsx}'], exclude: ['tests/build-output.test.ts'], restoreMocks: true },
});
