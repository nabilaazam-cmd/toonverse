import { request } from './client.js';
import { USE_MOCKS } from '../mocks/mockMode.js';
import * as mocks from '../mocks/notesMocks.js';

// Frontend functions for the episode notes routes in docs/api.md ("Episode notes").
// Each one calls the real API through request(), or the demo data when mock mode is on.
// Both need a logged-in user; otherwise they throw UNAUTHENTICATED (401).
// An episode that does not exist or belongs to someone else gives NOT_FOUND (404), and an id
// that is not a valid id gives VALIDATION_ERROR (400).

// GET /api/episodes/:episodeId/notes: returns the episode's note. An episode whose note has
// never been saved still gets one, with content "" and id, createdAt and updatedAt null (I8).
export async function getNote(episodeId) {
  if (USE_MOCKS) return mocks.getNote(episodeId);
  const data = await request('GET', `/api/episodes/${encodeURIComponent(episodeId)}/notes`);
  return data.note;
}

// PUT /api/episodes/:episodeId/notes: saves the whole note (0–20,000 characters). The first
// save creates it; later saves replace its content. Returns the saved note.
// Errors include VALIDATION_ERROR (for example content that is too long).
export async function saveNote(episodeId, content) {
  if (USE_MOCKS) return mocks.saveNote(episodeId, content);
  const data = await request('PUT', `/api/episodes/${encodeURIComponent(episodeId)}/notes`, {
    content,
  });
  return data.note;
}
