import { request } from './client.js';
import { USE_MOCKS } from '../mocks/mockMode.js';
import * as mocks from '../mocks/favoritesMocks.js';

// The favorites routes in docs/api.md ("Favorites", Tasks 10.12 and 10.14). Every route needs
// a login: without one they give UNAUTHENTICATED (401). In FYP 1 mock mode the in-memory mock
// in mocks/favoritesMocks.js answers instead (Task 185 decisions F1 and F3).

// POST /api/favorites/:seriesId: adds a series to the user's favorites and returns
// { favorite: { series, createdAt } }. Adding it again is harmless. A series without a
// published episode gives NOT_FOUND (404); a badly formatted id gives VALIDATION_ERROR (400).
export async function addFavorite(seriesId) {
  if (USE_MOCKS) return mocks.addFavorite(seriesId);
  return request('POST', `/api/favorites/${encodeURIComponent(seriesId)}`);
}

// DELETE /api/favorites/:seriesId: removes a series from the user's favorites (204, also when
// it was not a favorite). A badly formatted id gives VALIDATION_ERROR (400).
export async function removeFavorite(seriesId) {
  if (USE_MOCKS) return mocks.removeFavorite(seriesId);
  return request('DELETE', `/api/favorites/${encodeURIComponent(seriesId)}`);
}

// GET /api/favorites: { favorites: [...] }, newest favorite first. Each item is a Discover
// item ({ series, creator, latestEpisode, publishedCount }) plus favoritedAt.
export async function listFavorites() {
  if (USE_MOCKS) return mocks.listFavorites();
  return request('GET', '/api/favorites');
}
