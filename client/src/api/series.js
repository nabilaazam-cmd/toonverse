import { request } from './client.js';
import { USE_MOCKS } from '../mocks/mockMode.js';
import * as mocks from '../mocks/seriesMocks.js';

// Frontend functions for the series routes in docs/api.md ("Series").
// Each one calls the real API through request(), or the demo data when mock mode is on.
// All of them need a logged-in user; otherwise they throw UNAUTHENTICATED (401).
// A series that does not exist or belongs to someone else gives NOT_FOUND (404), and an id
// that is not a valid id gives VALIDATION_ERROR (400).

// POST /api/series: creates a series. description is optional (it defaults to "").
// Returns the new series. Errors include VALIDATION_ERROR.
export async function createSeries({ title, description }) {
  if (USE_MOCKS) return mocks.createSeries({ title, description });
  const data = await request('POST', '/api/series', { title, description });
  return data.series;
}

// GET /api/series/mine: returns the logged-in user's series for the dashboard. Each series
// also has episodeCount and lastEditedEpisode.
export async function listMySeries() {
  if (USE_MOCKS) return mocks.listMySeries();
  const data = await request('GET', '/api/series/mine');
  return data.series;
}

// GET /api/series/:seriesId: returns one of the user's series.
export async function getSeries(seriesId) {
  if (USE_MOCKS) return mocks.getSeries(seriesId);
  const data = await request('GET', `/api/series/${encodeURIComponent(seriesId)}`);
  return data.series;
}

// PATCH /api/series/:seriesId: changes the title, the description, or both. Fields left
// undefined are not sent. Returns the updated series. Errors include VALIDATION_ERROR.
export async function updateSeries(seriesId, { title, description }) {
  if (USE_MOCKS) return mocks.updateSeries(seriesId, { title, description });
  const data = await request('PATCH', `/api/series/${encodeURIComponent(seriesId)}`, {
    title,
    description,
  });
  return data.series;
}

// DELETE /api/series/:seriesId: deletes the series and its episodes.
// Returns nothing (204 No Content).
export async function deleteSeries(seriesId) {
  if (USE_MOCKS) return mocks.deleteSeries(seriesId);
  await request('DELETE', `/api/series/${encodeURIComponent(seriesId)}`);
}
