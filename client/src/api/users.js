import { request } from './client.js';
import { USE_MOCKS } from '../mocks/mockMode.js';
import * as mocks from '../mocks/authMocks.js';

// Frontend functions for the user routes in docs/api.md ("Users").
// Each one calls the real API through request(), or the demo data when mock mode is on.
// All of them need a logged-in user; otherwise they throw UNAUTHENTICATED (401).

// GET /api/users/me: returns the logged-in user's profile (the same object as me()).
export async function getProfile() {
  if (USE_MOCKS) return mocks.me();
  const data = await request('GET', '/api/users/me');
  return data.user;
}

// PATCH /api/users/me: changes the name, the bio, or both. Fields left undefined are not sent.
// Returns the updated user. Errors include VALIDATION_ERROR.
export async function updateProfile({ name, bio }) {
  if (USE_MOCKS) return mocks.updateProfile({ name, bio });
  const data = await request('PATCH', '/api/users/me', { name, bio });
  return data.user;
}

// PATCH /api/users/me/password: changes the password. Returns nothing (204 No Content).
// Errors include VALIDATION_ERROR and WRONG_PASSWORD.
export async function changePassword({ currentPassword, newPassword }) {
  if (USE_MOCKS) return mocks.changePassword({ currentPassword, newPassword });
  await request('PATCH', '/api/users/me/password', { currentPassword, newPassword });
}
