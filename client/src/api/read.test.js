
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
  getReadEpisode: vi.fn(),
}));

const { request } = await import('./client.js');
const mocks = await import('../mocks/seriesMocks.js');
const { getDiscoverSeries, getReadSeries, getReadEpisode } = await import('./read.js');

beforeEach(() => {
  vi.clearAllMocks();
  mode.mocks = false;
});

describe('Discover API with the real server', () => {
  it('gets the first page with the default limit of 12', async () => {
    const response = {
      items: [],
      page: 1,
      limit: 12,
      hasMore: false,
    };

    request.mockResolvedValue(response);

    await expect(getDiscoverSeries()).resolves.toBe(response);

    expect(request).toHaveBeenCalledWith(
      'GET',
      '/api/discover?page=1&limit=12',
    );
  });

  it('sends the requested page and limit', async () => {
    request.mockResolvedValue({ items: [], page: 2, limit: 6, hasMore: false });

    await getDiscoverSeries({ page: 2, limit: 6 });

    expect(request).toHaveBeenCalledWith(
      'GET',
      '/api/discover?page=2&limit=6',
    );
  });

  it('passes request errors through unchanged', async () => {
    const error = new Error('Discover is unavailable.');
    request.mockRejectedValue(error);

    await expect(getDiscoverSeries()).rejects.toBe(error);
  });
});

describe('Discover API in mock mode', () => {
  beforeEach(() => {
    mode.mocks = true;
  });

  it('uses the mock function and never calls the server', async () => {
    const response = { items: [], page: 1, limit: 12, hasMore: false };
    mocks.getDiscoverSeries.mockResolvedValue(response);

    await expect(getDiscoverSeries()).resolves.toBe(response);

    expect(mocks.getDiscoverSeries).toHaveBeenCalledWith({
      page: 1,
      limit: 12,
    });

    expect(request).not.toHaveBeenCalled();
  });

  it('passes custom pagination values to the mock function', async () => {
    mocks.getDiscoverSeries.mockResolvedValue({ items: [], page: 2, limit: 6 });

    await getDiscoverSeries({ page: 2, limit: 6 });

    expect(mocks.getDiscoverSeries).toHaveBeenCalledWith({
      page: 2,
      limit: 6,
    });

    expect(request).not.toHaveBeenCalled();
  });
});

describe('Series reader API with the real server', () => {
  it('gets the public series and returns the answer unchanged', async () => {
    const answer = { series: { id: '6730f2c4d5e6f7a8b9c0d1e3' }, episodes: [] };
    request.mockResolvedValue(answer);

    await expect(getReadSeries('6730f2c4d5e6f7a8b9c0d1e3')).resolves.toBe(answer);
    expect(request).toHaveBeenCalledWith('GET', '/api/read/series/6730f2c4d5e6f7a8b9c0d1e3');
  });

  it('encodes the id in the address', async () => {
    request.mockResolvedValue({ series: {}, episodes: [] });

    await getReadSeries('a/b?c');

    expect(request).toHaveBeenCalledWith('GET', '/api/read/series/a%2Fb%3Fc');
  });

  it('passes request errors through unchanged', async () => {
    const error = new Error('Series not found.');
    request.mockRejectedValue(error);

    await expect(getReadSeries('6730f2c4d5e6f7a8b9c0d1e3')).rejects.toBe(error);
  });
});

describe('Series reader API in mock mode', () => {
  beforeEach(() => {
    mode.mocks = true;
  });

  it('uses the mock function and never calls the server', async () => {
    const answer = { series: { id: '6730f2c4d5e6f7a8b9c0d1e3' }, episodes: [] };
    mocks.getReadSeries.mockResolvedValue(answer);

    await expect(getReadSeries('6730f2c4d5e6f7a8b9c0d1e3')).resolves.toBe(answer);
    expect(mocks.getReadSeries).toHaveBeenCalledWith('6730f2c4d5e6f7a8b9c0d1e3');
    expect(request).not.toHaveBeenCalled();
  });
});

describe('Reader view API with the real server', () => {
  it('gets the public episode and returns the answer unchanged', async () => {
    const answer = { episode: { id: '6730f6c0d1e2f3a4b5c6d7e8' }, images: [] };
    request.mockResolvedValue(answer);

    await expect(getReadEpisode('6730f6c0d1e2f3a4b5c6d7e8')).resolves.toBe(answer);
    expect(request).toHaveBeenCalledWith('GET', '/api/read/episodes/6730f6c0d1e2f3a4b5c6d7e8');
  });

  it('encodes the id in the address', async () => {
    request.mockResolvedValue({ episode: {}, images: [] });

    await getReadEpisode('a/b?c');

    expect(request).toHaveBeenCalledWith('GET', '/api/read/episodes/a%2Fb%3Fc');
  });

  it('passes request errors through unchanged', async () => {
    const error = new Error('Episode not found.');
    request.mockRejectedValue(error);

    await expect(getReadEpisode('6730f6c0d1e2f3a4b5c6d7e8')).rejects.toBe(error);
  });
});

describe('Reader view API in mock mode', () => {
  beforeEach(() => {
    mode.mocks = true;
  });

  it('uses the mock function and never calls the server', async () => {
    const answer = { episode: { id: '6730f6c0d1e2f3a4b5c6d7e8' }, images: [] };
    mocks.getReadEpisode.mockResolvedValue(answer);

    await expect(getReadEpisode('6730f6c0d1e2f3a4b5c6d7e8')).resolves.toBe(answer);
    expect(mocks.getReadEpisode).toHaveBeenCalledWith('6730f6c0d1e2f3a4b5c6d7e8');
    expect(request).not.toHaveBeenCalled();
  });
});
