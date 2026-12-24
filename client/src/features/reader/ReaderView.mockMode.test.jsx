import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AuthProvider } from '../../context/AuthContext.jsx';
import { logout } from '../../mocks/authMocks.js';
import { resetSeriesMocks } from '../../mocks/seriesMocks.js';
import DiscoverPage from '../discover/DiscoverPage.jsx';
import SeriesReaderPage from './SeriesReaderPage.jsx';
import ReaderView from './ReaderView.jsx';

// The FYP 1 check of Task 10.11 against the mock series module in client/src/mocks/ (Issue #21
// D8), with the real Discover and series reader pages and no backend, as a guest. Demo Webcomic
// 1 has episodes 1, 3 and 4 published (episode 3 with 20 panels) and episode 2 unpublished.
vi.mock('../../mocks/mockMode.js', () => ({ USE_MOCKS: true }));

const DEMO_EP2_UNPUBLISHED = 'e18000000000000000000102';
const DEMO_EP3 = 'e18000000000000000000103';
const SEED_DRAFT = '6730f8e2f3a4b5c6d7e8f9a0';

// AuthProvider: the pages' Favorite button (Task 10.14) needs the login state. Nobody is logged
// in here, so it is the guest version of the button.
function renderApp(path) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<DiscoverPage />} />
          <Route path="/read/series/:seriesId" element={<SeriesReaderPage />} />
          <Route path="/read/episodes/:episodeId" element={<ReaderView />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

function heading() {
  return screen.getByRole('heading', { level: 1 }).textContent;
}

function nav() {
  return screen.getByRole('navigation', { name: 'Episodes' });
}

let scrollTo;

beforeEach(async () => {
  resetSeriesMocks();
  await logout();
  scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => {
  scrollTo.mockRestore();
});

describe('Reader view in mock mode, as a guest', () => {
  it('shows the 20 panels of episode 3', async () => {
    renderApp(`/read/episodes/${DEMO_EP3}`);
    await act(async () => {});

    expect(heading()).toBe('Ep. 3 · Episode 3');
    const images = screen.getAllByRole('img');
    expect(images).toHaveLength(20);
    expect(images.every((image) => image.getAttribute('loading') === 'lazy')).toBe(true);
  });

  it('reads from Discover through the series to the episodes, skipping the unpublished one', async () => {
    renderApp('/');
    await act(async () => {});

    // Discover → Demo Webcomic 1 → its series reader page.
    fireEvent.click(screen.getByRole('link', { name: 'Demo Webcomic 1' }));
    await act(async () => {});
    const rows = within(screen.getByRole('list')).getAllByRole('link');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Ep. 1Episode 19 Dec',
      'Ep. 3Episode 310 Dec',
      'Ep. 4Episode 411 Dec',
    ]);

    // Episode 1: the first, so Previous is disabled; Next skips episode 2.
    fireEvent.click(rows[0]);
    await act(async () => {});
    expect(heading()).toBe('Ep. 1 · Episode 1');
    expect(within(nav()).getByRole('button', { name: /Previous/ }).disabled).toBe(true);

    fireEvent.click(within(nav()).getByRole('link', { name: /Next/ }));
    await act(async () => {});
    expect(heading()).toBe('Ep. 3 · Episode 3');
    expect(screen.getAllByRole('img')).toHaveLength(20);

    fireEvent.click(within(nav()).getByRole('link', { name: /Next/ }));
    await act(async () => {});
    expect(heading()).toBe('Ep. 4 · Episode 4');
    expect(within(nav()).getByRole('button', { name: /Next/ }).disabled).toBe(true);

    // Previous goes back to episode 3, and "Back to series" to the series reader page.
    fireEvent.click(within(nav()).getByRole('link', { name: /Previous/ }));
    await act(async () => {});
    expect(heading()).toBe('Ep. 3 · Episode 3');

    fireEvent.click(screen.getByRole('link', { name: /Back to series/ }));
    await act(async () => {});
    expect(heading()).toBe('Demo Webcomic 1');
  });

  it.each([
    ['the unpublished episode 2', DEMO_EP2_UNPUBLISHED],
    ['a draft', SEED_DRAFT],
  ])('shows "Episode not available" for %s', async (_case, id) => {
    renderApp(`/read/episodes/${id}`);
    await act(async () => {});

    expect(heading()).toBe('Episode not available');
    expect(screen.queryByRole('img')).toBeNull();
  });
});
