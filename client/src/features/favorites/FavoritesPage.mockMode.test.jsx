import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import AppLayout from '../../components/layout/AppLayout.jsx';
import { AuthProvider } from '../../context/AuthContext.jsx';
import { login, logout } from '../../mocks/authMocks.js';
import { resetFavoritesMocks } from '../../mocks/favoritesMocks.js';
import { resetSeriesMocks } from '../../mocks/seriesMocks.js';
import ProtectedRoute from '../../routes/ProtectedRoute.jsx';
import LoginPage from '../auth/LoginPage.jsx';
import DiscoverPage from '../discover/DiscoverPage.jsx';
import ReaderView from '../reader/ReaderView.jsx';
import SeriesReaderPage from '../reader/SeriesReaderPage.jsx';
import FavoritesPage from './FavoritesPage.jsx';

// The FYP 1 check of Task 10.14 against the in-memory mocks in client/src/mocks/ (Issue #21
// D8), with the real pages, header, login and ProtectedRoute and no backend: "Toggling the
// button updates the mock favorites, /favorites lists the series marked as favorites, and
// guests get the sign-in prompt". resetFavoritesMocks() does what a page reload does: in FYP 1
// favorites do not survive it (that check is FYP 2).
vi.mock('../../mocks/mockMode.js', () => ({ USE_MOCKS: true }));

const SECOND_SERIES = '6730f2c4d5e6f7a8b9c0d1e3';
const DEMO_EP3 = 'e18000000000000000000103'; // Demo Webcomic 1, episode 3

// window.scrollTo is called by the Reader view; jsdom does not implement it.
vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

function renderApp(path) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DiscoverPage />} />
            <Route path="/read/series/:seriesId" element={<SeriesReaderPage />} />
            <Route path="/read/episodes/:episodeId" element={<ReaderView />} />
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/favorites" element={<FavoritesPage />} />
            </Route>
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

function favoriteButton() {
  return screen.getByRole('button', { name: /Favorite/ });
}

function headerLink(name) {
  return within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name });
}

function favoriteTitles() {
  const list = screen.queryByRole('list');
  if (!list) return [];
  return within(list)
    .getAllByRole('listitem')
    .map((entry) => within(entry).getByRole('heading').textContent);
}

async function logInOnTheLoginPage() {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ayesha@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'demo-password-1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
  await act(async () => {});
}

beforeEach(async () => {
  resetSeriesMocks();
  resetFavoritesMocks();
  await logout();
});

describe('Favorites in mock mode', () => {
  it('asks a guest to log in, then saves from both reader pages and lists them', async () => {
    // A visitor on the second demo series' page presses Favorite: the sign-in window opens.
    renderApp(`/read/series/${SECOND_SERIES}`);
    await act(async () => {});
    expect(screen.queryByRole('link', { name: 'Favorites' })).toBeNull();

    fireEvent.click(favoriteButton());
    const dialog = screen.getByRole('dialog', { name: 'Log in to save favorites' });

    // Log in comes back to this page, now as Ayesha.
    fireEvent.click(within(dialog).getByRole('link', { name: 'Log in' }));
    await act(async () => {});
    await logInOnTheLoginPage();
    expect(
      screen.getByRole('heading', { level: 1, name: '[Mock] Second demo series' }),
    ).toBeTruthy();
    expect(favoriteButton().getAttribute('aria-pressed')).toBe('false');

    // Favorite it here.
    fireEvent.click(favoriteButton());
    await act(async () => {});
    expect(favoriteButton().textContent).toBe('★ Favorited');

    // Favorite Demo Webcomic 1 from its Reader view.
    fireEvent.click(headerLink('Discover'));
    await act(async () => {});
    fireEvent.click(screen.getByRole('link', { name: 'Demo Webcomic 1' }));
    await act(async () => {});
    fireEvent.click(screen.getAllByRole('link', { name: /Ep\. 3/ })[0]);
    await act(async () => {});
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Ep. 3 · Episode 3');
    expect(favoriteButton().textContent).toBe('☆ Favorite');
    fireEvent.click(favoriteButton());
    await act(async () => {});
    expect(favoriteButton().textContent).toBe('★ Favorited');

    // The Favorites page lists both, newest first.
    fireEvent.click(headerLink('Favorites'));
    await act(async () => {});
    expect(screen.getByRole('heading', { level: 1, name: 'Favorites' })).toBeTruthy();
    expect(favoriteTitles()).toEqual(['Demo Webcomic 1', '[Mock] Second demo series']);

    // Unfavorite the second series from its page; it leaves the list.
    fireEvent.click(screen.getByRole('link', { name: '[Mock] Second demo series' }));
    await act(async () => {});
    expect(favoriteButton().textContent).toBe('★ Favorited');
    fireEvent.click(favoriteButton());
    await act(async () => {});
    expect(favoriteButton().textContent).toBe('☆ Favorite');

    fireEvent.click(headerLink('Favorites'));
    await act(async () => {});
    expect(favoriteTitles()).toEqual(['Demo Webcomic 1']);
  });

  it('shows the empty state, and is empty again after a reload (FYP 1 in-memory mock)', async () => {
    await login({ email: 'ayesha@example.com', password: 'demo-password-1' });
    const first = renderApp('/favorites');
    await act(async () => {});
    expect(screen.getByText('No favorites yet.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Browse Discover' })).toBeTruthy();

    // Favorite a series, then "reload": the in-memory list is gone (refresh survival is FYP 2).
    first.unmount();
    const second = renderApp(`/read/series/${SECOND_SERIES}`);
    await act(async () => {});
    fireEvent.click(favoriteButton());
    await act(async () => {});
    expect(favoriteButton().textContent).toBe('★ Favorited');

    second.unmount();
    resetFavoritesMocks();
    renderApp('/favorites');
    await act(async () => {});
    expect(screen.getByText('No favorites yet.')).toBeTruthy();
  });

  it('sends a guest who opens /favorites to the login page, and back after logging in', async () => {
    renderApp('/favorites');
    await act(async () => {});

    expect(screen.getByRole('heading', { level: 1, name: 'Log in' })).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1, name: 'Favorites' })).toBeNull();

    await logInOnTheLoginPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Favorites' })).toBeTruthy();
    expect(screen.getByText('No favorites yet.')).toBeTruthy();
  });

  it("keeps each user's favorites separate", async () => {
    await login({ email: 'ayesha@example.com', password: 'demo-password-1' });
    const ayesha = renderApp(`/read/episodes/${DEMO_EP3}`);
    await act(async () => {});
    fireEvent.click(favoriteButton());
    await act(async () => {});
    expect(favoriteButton().textContent).toBe('★ Favorited');
    ayesha.unmount();

    // The admin has an empty list, and sees the same series as not a favorite.
    await logout();
    await login({ email: 'admin@example.com', password: 'demo-password-2' });
    const admin = renderApp('/favorites');
    await act(async () => {});
    expect(screen.getByText('No favorites yet.')).toBeTruthy();
    admin.unmount();

    // Ayesha's favorite is still there for her.
    await logout();
    await login({ email: 'ayesha@example.com', password: 'demo-password-1' });
    renderApp('/favorites');
    await act(async () => {});
    expect(favoriteTitles()).toEqual(['Demo Webcomic 1']);
  });
});
