import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.js';

// Test settings for the Toonverse client (Task 1.19). Run with `npm test -w client`.
// When this file exists, Vitest does not read vite.config.js on its own, so it is merged in
// here: tests use the same plugins (React) as the app.
//   environment 'jsdom': a browser-like page, so screens can be rendered and checked.
//   globals false:       tests import describe, it, expect and vi from 'vitest'.
//   css false:           styles are not processed; tests check content and behaviour.
//   setupFiles:          runs before every test file (src/test/setup.js).
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      globals: false,
      css: false,
      setupFiles: ['./src/test/setup.js'],
    },
  }),
);
