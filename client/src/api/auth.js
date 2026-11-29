import { request } from './client.js';
import { USE_MOCKS } from '../mocks/mockMode.js';
import * as mocks from '../mocks/authMocks.js';

// Frontend functions for the authentication routes in docs/api.md ("Authentication").
// Each one calls the real API through request(), or the demo data when mock mode is on.
// Failures throw ApiRequestError (see client.js), with the codes listed in docs/api.md.

// POST /api/auth/register: creates an account and logs the new user in.
// Returns the new user. Errors include VALIDATION_ERROR and EMAIL_TAKEN.
export async function register({ name, email, password }) {
  if (USE_MOCKS) return mocks.register({ name, email, password });
  const data = await request('POST', '/api/auth/register', { name, email, password });
  return data.user;
}

// POST /api/auth/login: logs in with email and password.
// Returns the user. Errors include INVALID_CREDENTIALS and ACCOUNT_SUSPENDED.
export async function login({ email, password }) {
  if (USE_MOCKS) return mocks.login({ email, password });
  const data = await request('POST', '/api/auth/login', { email, password });
  return data.user;
}

// POST /api/auth/logout: clears the login cookie. Returns nothing (204 No Content).
export async function logout() {
  if (USE_MOCKS) return mocks.logout();
  await request('POST', '/api/auth/logout');
}

// GET /api/auth/me: returns the logged-in user. The app calls it on start-up;
// UNAUTHENTICATED (401) means nobody is logged in.
export async function me() {
  if (USE_MOCKS) return mocks.me();
  const data = await request('GET', '/api/auth/me');
  return data.user;
}
