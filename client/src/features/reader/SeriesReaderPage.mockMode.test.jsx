import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AuthProvider } from '../../context/AuthContext.jsx';
import { logout } from '../../mocks/authMocks.js';
import { resetSeriesMocks } from '../../mocks/seriesMocks.js';
import DiscoverPage from '../discover/DiscoverPage.jsx';
import SeriesReaderPage from './SeriesReaderPage.jsx';

// The FYP 1 check of Task 10.10 ("Only published episodes are listed"): the series reader
// against the mock series module in client/src/mocks/ (Issue #21 D8), with the real Discover
// page and no backend, as a guest (nobody logged in).
vi.mock('../../mocks/mockMode.js', () => ({ USE_MOCKS: true }));

const MOONLIT = '6730f2c4d5e6f7a8b9c0d1e2';
const SECOND_SERIES = '6730f2c4d5e6f7a8b9c0d1e3';

// AuthProvider: the page's Favorite button (Task 10.14) needs the login state. Nobody is logged
// in here, so it is the guest version of the button.
function renderApp(path) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<DiscoverPage />} />
          <Route path="/read/series/:seriesId" element={<SeriesReaderPage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

beforeEach(async () => {
  resetSeriesMocks();
  await logout();
});

describe('Series reader in mock mode, as a guest', () => {
  it('lists only the published episode of the second demo series', async () => {
    renderApp(`/read/series/${SECOND_SERIES}`);
    await act(async () => {});

    expect(
      screen.getByRole('heading', { level: 1, name: '[Mock] Second demo series' }),
    ).toBeTruthy();
    expect(screen.getByText('by Ayesha Khan')).toBeTruthy();

    const rows = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual(['Ep. 1[Mock] Pilot9 Nov']);
    expect(screen.queryByText('[Mock] Episode three')).toBeNull();
  });

  it('shows "Series not found" for a series with only drafts', async () => {
    renderApp(`/read/series/${MOONLIT}`);
    await act(async () => {});

    expect(screen.getByRole('heading', { level: 1, name: 'Series not found' })).toBeTruthy();
    expect(screen.queryByText('Moonlit Bakery')).toBeNull();
  });

  it('opens a series from its Discover card title', async () => {
    renderApp('/');
    await act(async () => {});
    // The second demo series was published before the 12 Discover-only demo series, so its
    // card is on the second Discover page.
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await act(async () => {});

    fireEvent.click(screen.getByRole('link', { name: '[Mock] Second demo series' }));
    await act(async () => {});

    expect(
      screen.getByRole('heading', { level: 1, name: '[Mock] Second demo series' }),
    ).toBeTruthy();
    expect(screen.getByText('[Mock] Pilot')).toBeTruthy();
  });

  it('opens a Discover-only demo series from its card title', async () => {
    renderApp('/');
    await act(async () => {});

    fireEvent.click(screen.getByRole('link', { name: 'Demo Webcomic 1' }));
    await act(async () => {});

    expect(screen.getByRole('heading', { level: 1, name: 'Demo Webcomic 1' })).toBeTruthy();
    expect(screen.getByText('by ToonVerse Creator')).toBeTruthy();
    expect(screen.getByText('Episode 1')).toBeTruthy();
  });
});
