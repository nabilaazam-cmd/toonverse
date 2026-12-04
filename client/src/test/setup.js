import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Runs before every client test file (Task 1.19, see vitest.config.js).
// React Testing Library only removes rendered screens by itself when Vitest's globals are on.
// They are off in Toonverse, so each test's screen is removed here, and the next test starts
// with an empty page.
afterEach(() => {
  cleanup();
});
