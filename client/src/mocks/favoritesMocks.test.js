import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { login, logout } from './authMocks.js';
import { deleteEpisode, deleteSeries, getDiscoverItem, resetSeriesMocks } from './seriesMocks.js';
import {
  addFavorite,
  listFavorites,
  removeFavorite,
  resetFavoritesMocks,
} from './favoritesMocks.js';

// The FYP 1 favorites mock (Task 185 decisions F1 and F2) against docs/api.md "Favorites".

const SECOND_SERIES = '6730f2c4d5e6f7a8b9c0d1e3'; // Ayesha's, with one published episode
const SECOND_SERIES_PILOT = '6730f6c0d1e2f3a4b5c6d7e8'; // that published episode
const MOONLIT = '6730f2c4d5e6f7a8b9c0d1e2'; // Ayesha's, drafts only
const DEMO_1 = 'd18000000000000000000001';
const DEMO_5 = 'd18000000000000000000005';
const MISSING = 'ffffffffffffffffffffffff';

async function loginAyesha() {
  await login({ email: 'ayesha@example.com', password: 'demo-password-1' });
}

async function loginAdmin() {
  await login({ email: 'admin@example.com', password: 'demo-password-2' });
}

async function listedIds() {
  const { favorites } = await listFavorites();
  return favorites.map((item) => item.series.id);
}

beforeEach(async () => {
  resetSeriesMocks();
  resetFavoritesMocks();
  await logout();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('favorites mock: adding', () => {
  it('adds a series with a published episode and returns the favorite', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-24T10:00:00.000Z') });
    await loginAyesha();

    await expect(addFavorite(SECOND_SERIES)).resolves.toEqual({
      favorite: { series: SECOND_SERIES, createdAt: '2026-12-24T10:00:00.000Z' },
    });
    expect(await listedIds()).toEqual([SECOND_SERIES]);
  });

  it('adding again is harmless: one favorite, with the original createdAt', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-24T10:00:00.000Z') });
    await loginAyesha();
    await addFavorite(DEMO_1);

    vi.setSystemTime(new Date('2026-12-24T11:00:00.000Z'));
    const again = await addFavorite(DEMO_1);

    expect(again.favorite.createdAt).toBe('2026-12-24T10:00:00.000Z');
    expect(await listedIds()).toEqual([DEMO_1]);
  });

  it.each([
    ['a series with only drafts', MOONLIT],
    ['a series that does not exist', MISSING],
  ])('gives 404 NOT_FOUND for %s', async (_case, id) => {
    await loginAyesha();

    await expect(addFavorite(id)).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });
    expect(await listedIds()).toEqual([]);
  });

  it('gives 400 VALIDATION_ERROR for a badly formatted id', async () => {
    await loginAyesha();

    await expect(addFavorite('not-an-id')).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  });
});

describe('favorites mock: removing', () => {
  it('removes a favorite', async () => {
    await loginAyesha();
    await addFavorite(DEMO_1);
    await addFavorite(DEMO_5);

    await expect(removeFavorite(DEMO_1)).resolves.toBeUndefined();

    expect(await listedIds()).toEqual([DEMO_5]);
  });

  it.each([
    ['a series that is not a favorite', DEMO_5],
    ['a series that does not exist', MISSING],
  ])('succeeds for %s, like 204', async (_case, id) => {
    await loginAyesha();
    await addFavorite(DEMO_1);

    await expect(removeFavorite(id)).resolves.toBeUndefined();
    expect(await listedIds()).toEqual([DEMO_1]);
  });

  it('gives 400 VALIDATION_ERROR for a badly formatted id', async () => {
    await loginAyesha();

    await expect(removeFavorite('not-an-id')).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  });
});

describe('favorites mock: listing', () => {
  it('is empty at first', async () => {
    await loginAyesha();

    await expect(listFavorites()).resolves.toEqual({ favorites: [] });
  });

  it('lists the newest favorite first', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-24T10:00:00.000Z') });
    await loginAyesha();
    await addFavorite(DEMO_5);
    vi.setSystemTime(new Date('2026-12-24T11:00:00.000Z'));
    await addFavorite(SECOND_SERIES);
    vi.setSystemTime(new Date('2026-12-24T12:00:00.000Z'));
    await addFavorite(DEMO_1);

    expect(await listedIds()).toEqual([DEMO_1, SECOND_SERIES, DEMO_5]);
  });

  it('keeps newest first for favorites added in the same millisecond', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-24T10:00:00.000Z') });
    await loginAyesha();
    await addFavorite(DEMO_5);
    await addFavorite(DEMO_1);

    expect(await listedIds()).toEqual([DEMO_1, DEMO_5]);
  });

  it('gives each item as a Discover item plus favoritedAt', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-24T10:00:00.000Z') });
    await loginAyesha();
    await addFavorite(DEMO_1);

    const { favorites } = await listFavorites();

    expect(favorites).toEqual([
      { ...getDiscoverItem(DEMO_1), favoritedAt: '2026-12-24T10:00:00.000Z' },
    ]);
    expect(favorites[0]).toEqual({
      series: {
        id: DEMO_1,
        title: 'Demo Webcomic 1',
        description: 'A published mock series for Discover pagination.',
      },
      creator: { id: 'd18000000000000000000000', name: 'ToonVerse Creator' },
      latestEpisode: {
        id: 'e18000000000000000000104',
        number: 4,
        title: 'Episode 4',
        publishedAt: '2026-12-11T12:00:00.000Z',
      },
      publishedCount: 3,
      favoritedAt: '2026-12-24T10:00:00.000Z',
    });
  });

  it('leaves out a series that no longer has a published episode', async () => {
    await loginAyesha();
    await addFavorite(SECOND_SERIES);
    await addFavorite(DEMO_1);

    // Ayesha deletes the second series' only published episode ("[Mock] Pilot").
    await deleteEpisode(SECOND_SERIES_PILOT);

    expect(getDiscoverItem(SECOND_SERIES)).toBeNull();
    expect(await listedIds()).toEqual([DEMO_1]);
  });

  it('leaves out a series that was deleted', async () => {
    await loginAyesha();
    await addFavorite(SECOND_SERIES);

    await deleteSeries(SECOND_SERIES);

    expect(await listedIds()).toEqual([]);
  });
});

describe('favorites mock: login and separate lists', () => {
  it.each([
    ['adding', () => addFavorite(DEMO_1)],
    ['removing', () => removeFavorite(DEMO_1)],
    ['listing', () => listFavorites()],
  ])('gives 401 UNAUTHENTICATED for %s without a login', async (_case, call) => {
    await expect(call()).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
  });

  it('checks the login before the id', async () => {
    await expect(addFavorite('not-an-id')).rejects.toMatchObject({ status: 401 });
  });

  it('keeps a separate list for each user', async () => {
    await loginAyesha();
    await addFavorite(DEMO_1);

    await logout();
    await loginAdmin();
    expect(await listedIds()).toEqual([]);
    await addFavorite(DEMO_5);

    await logout();
    await loginAyesha();
    expect(await listedIds()).toEqual([DEMO_1]);
  });

  it('starts empty again after a reset, as after a page reload', async () => {
    await loginAyesha();
    await addFavorite(DEMO_1);

    resetFavoritesMocks();

    expect(await listedIds()).toEqual([]);
  });
});
