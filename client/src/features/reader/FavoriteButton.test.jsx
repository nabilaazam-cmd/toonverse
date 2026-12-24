import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ApiRequestError } from '../../api/client.js';
import { addFavorite, listFavorites, removeFavorite } from '../../api/favorites.js';
import { useAuth } from '../../context/AuthContext.jsx';
import FavoriteButton from './FavoriteButton.jsx';

vi.mock('../../api/favorites.js', () => ({
  addFavorite: vi.fn(),
  removeFavorite: vi.fn(),
  listFavorites: vi.fn(),
}));

vi.mock('../../context/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}));

const SERIES_ID = '6730f2c4d5e6f7a8b9c0d1e3';
const OTHER_ID = 'd18000000000000000000001';
const AYESHA = { id: '6730f1a2b3c4d5e6f7a8b9c0', name: 'Ayesha Khan' };

function favoriteItem(id) {
  return {
    series: { id, title: 'A series', description: '' },
    creator: { id: 'c', name: 'Creator' },
    latestEpisode: { id: 'e', number: 1, title: 'Ep', publishedAt: '2026-12-01T12:00:00.000Z' },
    publishedCount: 1,
    favoritedAt: '2026-12-24T10:00:00.000Z',
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function renderButton(path = `/read/series/${SERIES_ID}`) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <FavoriteButton seriesId={SERIES_ID} />
    </MemoryRouter>,
  );
}

function signedIn() {
  useAuth.mockReturnValue({ status: 'authenticated', user: AYESHA });
}

async function renderSignedIn(favorites = []) {
  signedIn();
  listFavorites.mockResolvedValue({ favorites });
  renderButton();
  await act(async () => {});
  return screen.getByRole('button', { name: /Favorite/ });
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('FavoriteButton when logged in', () => {
  it('starts as "Favorite" when the series is not in the list', async () => {
    const button = await renderSignedIn([favoriteItem(OTHER_ID)]);

    expect(button.textContent).toBe('☆ Favorite');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.disabled).toBe(false);
  });

  it('starts as "Favorited" when the series is in the list', async () => {
    const button = await renderSignedIn([favoriteItem(OTHER_ID), favoriteItem(SERIES_ID)]);

    expect(button.textContent).toBe('★ Favorited');
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });

  it('is disabled until the list has answered', async () => {
    signedIn();
    const list = deferred();
    listFavorites.mockReturnValue(list.promise);
    renderButton();

    expect(screen.getByRole('button', { name: /Favorite/ }).disabled).toBe(true);

    await act(async () => list.resolve({ favorites: [] }));

    expect(screen.getByRole('button', { name: /Favorite/ }).disabled).toBe(false);
  });

  it('adds the favorite, waiting for the answer', async () => {
    const button = await renderSignedIn();
    const add = deferred();
    addFavorite.mockReturnValue(add.promise);

    fireEvent.click(button);

    expect(addFavorite).toHaveBeenCalledWith(SERIES_ID);
    expect(button.disabled).toBe(true);
    expect(button.textContent).toBe('Saving...');

    await act(async () => add.resolve({ favorite: { series: SERIES_ID } }));

    expect(button.textContent).toBe('★ Favorited');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(removeFavorite).not.toHaveBeenCalled();
  });

  it('removes the favorite', async () => {
    const button = await renderSignedIn([favoriteItem(SERIES_ID)]);
    removeFavorite.mockResolvedValue(null);

    fireEvent.click(button);
    expect(button.textContent).toBe('Removing...');
    await act(async () => {});

    expect(removeFavorite).toHaveBeenCalledWith(SERIES_ID);
    expect(button.textContent).toBe('☆ Favorite');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(addFavorite).not.toHaveBeenCalled();
  });

  it('keeps its state and says so when saving fails', async () => {
    const button = await renderSignedIn();
    addFavorite.mockRejectedValue(
      new ApiRequestError({ status: 500, code: 'INTERNAL_ERROR', message: 'Error' }),
    );

    fireEvent.click(button);
    await act(async () => {});

    expect(button.textContent).toBe('☆ Favorite');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByRole('alert').textContent).toContain(
      "Couldn't update your favorites. Try again.",
    );

    // Trying again clears the message, and works.
    addFavorite.mockResolvedValue({ favorite: { series: SERIES_ID } });
    fireEvent.click(button);
    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    expect(button.textContent).toBe('★ Favorited');
  });

  it('can still be used when the list cannot be loaded', async () => {
    signedIn();
    listFavorites.mockRejectedValue(new TypeError('Failed to fetch'));
    renderButton();
    await act(async () => {});

    const button = screen.getByRole('button', { name: /Favorite/ });
    expect(screen.getByRole('alert').textContent).toContain("Couldn't check your favorites.");
    expect(button.textContent).toBe('☆ Favorite');
    expect(button.disabled).toBe(false);
  });

  it('never opens the sign-in window', async () => {
    const button = await renderSignedIn();
    addFavorite.mockResolvedValue({ favorite: { series: SERIES_ID } });

    fireEvent.click(button);
    await act(async () => {});

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('FavoriteButton for visitors and guests', () => {
  it.each(['anonymous', 'guest'])(
    'opens the sign-in window for status "%s" and sends nothing',
    async (status) => {
      useAuth.mockReturnValue({ status, user: null });
      renderButton(`/read/series/${SERIES_ID}?from=discover`);

      const button = screen.getByRole('button', { name: /Favorite/ });
      expect(button.textContent).toBe('☆ Favorite');
      expect(button.getAttribute('aria-haspopup')).toBe('dialog');
      expect(button.hasAttribute('aria-pressed')).toBe(false);

      fireEvent.click(button);

      const dialog = screen.getByRole('dialog', { name: 'Log in to save favorites' });
      expect(within(dialog).getByRole('link', { name: 'Log in' }).getAttribute('href')).toBe(
        `/login?next=${encodeURIComponent(`/read/series/${SERIES_ID}?from=discover`)}`,
      );
      expect(within(dialog).getByRole('link', { name: 'Register' }).getAttribute('href')).toBe(
        '/register',
      );
      expect(listFavorites).not.toHaveBeenCalled();
      expect(addFavorite).not.toHaveBeenCalled();
      expect(removeFavorite).not.toHaveBeenCalled();
    },
  );

  it('closes the sign-in window with Cancel', async () => {
    useAuth.mockReturnValue({ status: 'anonymous', user: null });
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: /Favorite/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is disabled while the login check is still running', () => {
    useAuth.mockReturnValue({ status: 'loading', user: null });
    renderButton();

    expect(screen.getByRole('button', { name: /Favorite/ }).disabled).toBe(true);
    expect(listFavorites).not.toHaveBeenCalled();
  });
});
