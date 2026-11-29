// Mock mode lets the frontend run without the backend during FYP 1 (Issue #21 D8).
// It is on only when VITE_USE_MOCKS is exactly "true" (set it in client/.env.local).
// It is off by default. Never turn it on for a production build: the site would then
// accept the fake demo accounts in authMocks.js instead of real logins.
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';
