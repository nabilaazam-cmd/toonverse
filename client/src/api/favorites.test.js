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

vi.mock('../mocks/favoritesMocks.js', () => ({
  addFavorite: vi.fn(),
  removeFavorite: vi.fn(),
  listFavorites: vi.fn(),
}));

const { request } = await import('./client.js');
const mocks = await import('../mocks/favoritesMocks.js');
const { addFavorite, removeFavorite, listFavorites } = await import('./favorites.js');

const SERIES_ID = '6730f2c4d5e6f7a8b9c0d1e3';

beforeEach(() => {
  vi.clearAllMocks();
  mode.mocks = false;
});

describe('Favorites API with the real server', () => {
  it('adds a favorite with POST /api/favorites/:seriesId and no body', async () => {
    const answer = { favorite: { series: SERIES_ID, createdAt: '2026-12-24T10:00:00.000Z' } };
    request.mockResolvedValue(answer);

    await expect(addFavorite(SERIES_ID)).resolves.toEqual(answer);
    expect(request).toHaveBeenCalledWith('POST', `/api/favorites/${SERIES_ID}`);
  });

  it('removes a favorite with DELETE /api/favorites/:seriesId', async () => {
    request.mockResolvedValue(null);

    await expect(removeFavorite(SERIES_ID)).resolves.toBeNull();
    expect(request).toHaveBeenCalledWith('DELETE', `/api/favorites/${SERIES_ID}`);
  });

  it('lists favorites with GET /api/favorites', async () => {
    request.mockResolvedValue({ favorites: [] });

    await expect(listFavorites()).resolves.toEqual({ favorites: [] });
    expect(request).toHaveBeenCalledWith('GET', '/api/favorites');
  });

  it('encodes the series id in the path', async () => {
    request.mockResolvedValue(null);

    await addFavorite('a/b?c');
    await removeFavorite('a/b?c');

    expect(request).toHaveBeenNthCalledWith(1, 'POST', '/api/favorites/a%2Fb%3Fc');
    expect(request).toHaveBeenNthCalledWith(2, 'DELETE', '/api/favorites/a%2Fb%3Fc');
  });

  it('passes errors through unchanged', async () => {
    const error = Object.assign(new Error('Please log in to continue.'), {
      status: 401,
      code: 'UNAUTHENTICATED',
    });
    request.mockRejectedValue(error);

    await expect(listFavorites()).rejects.toBe(error);
  });

  it('does not use the mock', async () => {
    request.mockResolvedValue({ favorites: [] });

    await listFavorites();

    expect(mocks.listFavorites).not.toHaveBeenCalled();
  });
});

describe('Favorites API in mock mode', () => {
  beforeEach(() => {
    mode.mocks = true;
  });

  it('uses the mock for every route and never calls the server', async () => {
    mocks.addFavorite.mockResolvedValue({ favorite: { series: SERIES_ID } });
    mocks.removeFavorite.mockResolvedValue(undefined);
    mocks.listFavorites.mockResolvedValue({ favorites: [] });

    await expect(addFavorite(SERIES_ID)).resolves.toEqual({ favorite: { series: SERIES_ID } });
    await expect(removeFavorite(SERIES_ID)).resolves.toBeUndefined();
    await expect(listFavorites()).resolves.toEqual({ favorites: [] });

    expect(mocks.addFavorite).toHaveBeenCalledWith(SERIES_ID);
    expect(mocks.removeFavorite).toHaveBeenCalledWith(SERIES_ID);
    expect(mocks.listFavorites).toHaveBeenCalledWith();
    expect(request).not.toHaveBeenCalled();
  });
});
