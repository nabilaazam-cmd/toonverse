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

export async function getReadSeries(seriesId) {
  if (USE_MOCKS) {
    return mocks.getReadSeries(seriesId);
  }

  return request(
    'GET',
    `/api/read/series/${encodeURIComponent(seriesId)}`,
  );
}
