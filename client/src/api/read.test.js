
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
}));

const { request } = await import('./client.js');
const mocks = await import('../mocks/seriesMocks.js');
const { getDiscoverSeries } = await import('./read.js');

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
