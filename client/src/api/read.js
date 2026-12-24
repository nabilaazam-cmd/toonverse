import { request } from './client.js';
import { USE_MOCKS } from '../mocks/mockMode.js';
import * as mocks from '../mocks/seriesMocks.js';

export async function getDiscoverSeries({ page = 1, limit = 12 } = {}) {
  if (USE_MOCKS) {
    return mocks.getDiscoverSeries({ page, limit });
  }

  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  return request('GET', `/api/discover?${params.toString()}`);
}

// GET /api/read/series/:seriesId (docs/api.md "Public reading"): a series and its published
// episodes for the series reader page (Task 10.10). Public: no login is needed.
// Returns { series: { id, title, description, creator: { id, name } }, episodes }, with only
// published episodes, in number order. A series that does not exist or has no published
// episode gives NOT_FOUND (404); a badly formatted id gives VALIDATION_ERROR (400).
export async function getReadSeries(seriesId) {
  if (USE_MOCKS) return mocks.getReadSeries(seriesId);
  return request('GET', `/api/read/series/${encodeURIComponent(seriesId)}`);
}

// GET /api/read/episodes/:episodeId (docs/api.md "Public reading"): one published episode for
// the Reader view (Task 10.11). Public: no login is needed.
// Returns { episode: { id, series, number, title, publishedAt }, images, previousEpisodeId,
// nextEpisodeId }: the panel image URLs in order, and the nearest published episodes before and
// after it (null at either end). A draft, an unpublished or a missing episode gives NOT_FOUND
// (404); a badly formatted id gives VALIDATION_ERROR (400).
export async function getReadEpisode(episodeId) {
  if (USE_MOCKS) return mocks.getReadEpisode(episodeId);
  return request('GET', `/api/read/episodes/${encodeURIComponent(episodeId)}`);
}
