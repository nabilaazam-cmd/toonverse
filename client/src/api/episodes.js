import { request } from './client.js';
import { USE_MOCKS } from '../mocks/mockMode.js';
import * as mocks from '../mocks/seriesMocks.js';

// Frontend functions for the episode routes in docs/api.md ("Episodes").
// Each one calls the real API through request(), or the demo data when mock mode is on.
// All of them need a logged-in user; otherwise they throw UNAUTHENTICATED (401).
// A series or episode that does not exist or belongs to someone else gives NOT_FOUND (404),
// and an id that is not a valid id gives VALIDATION_ERROR (400).

// POST /api/series/:seriesId/episodes: adds a draft episode numbered one higher than the
// highest number in the series. title is optional (it defaults to "").
// Returns the new episode. Errors include VALIDATION_ERROR.
export async function createEpisode(seriesId, { title } = {}) {
  if (USE_MOCKS) return mocks.createEpisode(seriesId, { title });
  const data = await request('POST', `/api/series/${encodeURIComponent(seriesId)}/episodes`, {
    title,
  });
  return data.episode;
}

// GET /api/series/:seriesId/episodes: returns the series' episodes, sorted by number.
export async function listEpisodes(seriesId) {
  if (USE_MOCKS) return mocks.listEpisodes(seriesId);
  const data = await request('GET', `/api/series/${encodeURIComponent(seriesId)}/episodes`);
  return data.episodes;
}

// PUT /api/series/:seriesId/episodes/order: episodeIds lists every episode of the series
// exactly once, in the new order. Returns the episodes in that order, renumbered 1, 2, 3 ...
// Errors include VALIDATION_ERROR.
export async function reorderEpisodes(seriesId, episodeIds) {
  if (USE_MOCKS) return mocks.reorderEpisodes(seriesId, episodeIds);
  const data = await request('PUT', `/api/series/${encodeURIComponent(seriesId)}/episodes/order`, {
    episodeIds,
  });
  return data.episodes;
}

// GET /api/episodes/:episodeId: returns one of the user's episodes.
export async function getEpisode(episodeId) {
  if (USE_MOCKS) return mocks.getEpisode(episodeId);
  const data = await request('GET', `/api/episodes/${encodeURIComponent(episodeId)}`);
  return data.episode;
}

// PATCH /api/episodes/:episodeId: changes the title ("" makes it untitled again).
// Returns the updated episode. Errors include VALIDATION_ERROR.
export async function updateEpisode(episodeId, { title }) {
  if (USE_MOCKS) return mocks.updateEpisode(episodeId, { title });
  const data = await request('PATCH', `/api/episodes/${encodeURIComponent(episodeId)}`, {
    title,
  });
  return data.episode;
}

// DELETE /api/episodes/:episodeId: deletes the episode. The other episodes keep their
// numbers. Returns nothing (204 No Content).
export async function deleteEpisode(episodeId) {
  if (USE_MOCKS) return mocks.deleteEpisode(episodeId);
  await request('DELETE', `/api/episodes/${encodeURIComponent(episodeId)}`);
}
