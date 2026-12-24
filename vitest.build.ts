import { defineConfig } from 'vitest/config';

/** Checks the finished files in dist/. Run with `npm run test:build`. */
export default defineConfig({ test: { include: ['tests/build-output.test.ts'], environment: 'node' } });
