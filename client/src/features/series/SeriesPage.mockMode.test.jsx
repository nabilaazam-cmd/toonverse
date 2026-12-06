import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { login, logout } from '../../mocks/authMocks.js';
import { resetSeriesMocks } from '../../mocks/seriesMocks.js';
import { ToastProvider } from '../../components/ui/Toast.jsx';
import DashboardPage from '../dashboard/DashboardPage.jsx';
import SeriesPage from './SeriesPage.jsx';

// The FYP 1 check of Task 4.15 ("Deleted series disappears from the dashboard"): the delete
// series flow against the mock series module in client/src/mocks/ (Issue #21 D8), with the
// real dashboard and no backend. The mock keeps changes in memory only (resetSeriesMocks()
// here does what a page reload does).
vi.mock('../../mocks/mockMode.js', () => ({ USE_MOCKS: true }));

// The two demo series in seriesMocks.js, both owned by the demo user Ayesha.
const MOONLIT = '6730f2c4d5e6f7a8b9c0d1e2';
const SECOND_SERIES = '6730f2c4d5e6f7a8b9c0d1e3';

function renderApp(path) {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/series/:seriesId" element={<SeriesPage />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

// The series titles on the dashboard cards.
function dashboardTitles() {
  return screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
}

async function deleteSeriesFromItsPage(title, episodesText) {
  await screen.findByRole('heading', { level: 1, name: title });
  fireEvent.click(screen.getByRole('button', { name: 'Delete series' }));
  const dialog = screen.getByRole('alertdialog', { name: `Delete "${title}"?` });
  expect(within(dialog).getByText(episodesText)).toBeTruthy();
  await act(async () =>
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete series' })),
  );
}

beforeEach(async () => {
  localStorage.clear();
  resetSeriesMocks();
  await login({ email: 'ayesha@example.com', password: 'demo-password-1' });
});

afterEach(async () => {
  await logout();
  localStorage.clear();
});

describe('Delete series with the mock series module (FYP 1)', () => {
  it('a deleted series disappears from the dashboard, and the other one stays', async () => {
    const first = renderApp('/dashboard');
    await screen.findByRole('heading', { level: 1, name: 'My series' });
    expect(dashboardTitles()).toEqual(['Moonlit Bakery', '[Mock] Second demo series']);
    first.unmount();

    renderApp(`/series/${SECOND_SERIES}`);
    await deleteSeriesFromItsPage(
      '[Mock] Second demo series',
      'This also deletes its 3 episodes. This cannot be undone.',
    );

    // Back on the dashboard, which loaded its list afresh.
    await screen.findByRole('heading', { level: 1, name: 'My series' });
    expect(screen.getByText('Series deleted')).toBeTruthy();
    expect(dashboardTitles()).toEqual(['Moonlit Bakery']);
  });

  it('deleting the last series shows the empty dashboard', async () => {
    const first = renderApp(`/series/${MOONLIT}`);
    await deleteSeriesFromItsPage(
      'Moonlit Bakery',
      'This also deletes its 2 episodes. This cannot be undone.',
    );
    await screen.findByRole('heading', { level: 1, name: 'My series' });
    expect(dashboardTitles()).toEqual(['[Mock] Second demo series']);
    first.unmount();

    renderApp(`/series/${SECOND_SERIES}`);
    await deleteSeriesFromItsPage(
      '[Mock] Second demo series',
      'This also deletes its 3 episodes. This cannot be undone.',
    );

    await screen.findByRole('button', { name: 'Create your first series' });
    expect(screen.queryAllByRole('heading', { level: 2 })).toEqual([]);
  });

  it('the deleted series and its episodes are gone: opening it again shows Series not found', async () => {
    renderApp(`/series/${SECOND_SERIES}`);
    await deleteSeriesFromItsPage(
      '[Mock] Second demo series',
      'This also deletes its 3 episodes. This cannot be undone.',
    );
    await screen.findByRole('heading', { level: 1, name: 'My series' });

    // The address of the deleted series, opened again while the app still runs.
    const { unmount } = renderApp(`/series/${SECOND_SERIES}`);
    expect(await screen.findByRole('heading', { level: 1, name: 'Series not found' })).toBeTruthy();
    unmount();
  });
});
