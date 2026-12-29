import { beforeEach, describe, expect, it, vi } from 'vitest';

const mode = vi.hoisted(() => ({ mocks: false }));

vi.mock('../mocks/mockMode.js', () => ({
  get USE_MOCKS() {
    return mode.mocks;
  },
}));

vi.mock('./client.js', () => ({
  request: vi.fn(),
}));

vi.mock('../mocks/seriesMocks.js', () => ({
  getDiscoverSeries: vi.fn(),
  getReadSeries: vi.fn(),
}));

const { request } = await import('./client.js');
const mocks = await import('../mocks/seriesMocks.js');
const { getDiscoverSeries, getReadSeries } = await import('./read.js');

beforeEach(() => {
  vi.clearAllMocks();
  mode.mocks = false;
});

describe('Discover API with the real server', () => {
  it('gets the first page with the default limit of 12', async () => {
    const response = { items: [] };
    request.mockResolvedValue(response);

    await expect(getDiscoverSeries()).resolves.toBe(response);

    expect(request).toHaveBeenCalledWith(
      'GET',
      '/api/discover?page=1&limit=12',
    );
  });

  it('sends the requested page and limit', async () => {
    request.mockResolvedValue({ items: [] });

    await getDiscoverSeries({ page: 2, limit: 6 });

    expect(request).toHaveBeenCalledWith(
      'GET',
      '/api/discover?page=2&limit=6',
    );
  });

  it('passes request errors through unchanged', async () => {
    const error = new Error('Network error');
    request.mockRejectedValue(error);

    await expect(getDiscoverSeries()).rejects.toBe(error);
  });
});

describe('Discover API in mock mode', () => {
  it('uses the mock function and never calls the server', async () => {
    const response = { items: [] };
    mocks.getDiscoverSeries.mockResolvedValue(response);
    mode.mocks = true;

    await expect(getDiscoverSeries()).resolves.toBe(response);

    expect(mocks.getDiscoverSeries).toHaveBeenCalledWith({
      page: 1,
      limit: 12,
    });
    expect(request).not.toHaveBeenCalled();
  });

  it('passes custom pagination values to the mock function', async () => {
    mocks.getDiscoverSeries.mockResolvedValue({ items: [] });
    mode.mocks = true;

    await getDiscoverSeries({ page: 3, limit: 5 });

    expect(mocks.getDiscoverSeries).toHaveBeenCalledWith({
      page: 3,
      limit: 5,
    });
  });
});

describe('Series Reader API with the real server', () => {
  it('requests the public series reader endpoint', async () => {
    const response = { series: {}, episodes: [] };
    request.mockResolvedValue(response);

    await expect(getReadSeries('series-123')).resolves.toBe(response);

    expect(request).toHaveBeenCalledWith(
      'GET',
      '/api/read/series/series-123',
    );
  });

  it('encodes the series id in the URL', async () => {
    request.mockResolvedValue({ series: {}, episodes: [] });

    await getReadSeries('series/123');

    expect(request).toHaveBeenCalledWith(
      'GET',
      '/api/read/series/series%2F123',
    );
  });

  it('passes request errors through unchanged', async () => {
    const error = new Error('Series not found');
    request.mockRejectedValue(error);

    await expect(getReadSeries('missing-id')).rejects.toBe(error);
  });
});

describe('Series Reader API in mock mode', () => {
  it('uses the public reader mock and never calls the server', async () => {
    const response = { series: {}, episodes: [] };
    mocks.getReadSeries.mockResolvedValue(response);
    mode.mocks = true;

    await expect(getReadSeries('series-123')).resolves.toBe(response);

    expect(mocks.getReadSeries).toHaveBeenCalledWith('series-123');
    expect(request).not.toHaveBeenCalled();
  });
});
