import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { login, logout } from '../../mocks/authMocks.js';
import { resetSeriesMocks } from '../../mocks/seriesMocks.js';
import { ToastProvider } from '../../components/ui/Toast.jsx';
import SeriesPage from './SeriesPage.jsx';

// The FYP 1 check of Task 4.14 (plan, PR #71): the episode actions work against the mock
// series module in client/src/mocks/ (Issue #21 D8), with no backend. The mock keeps changes in
// memory only: they stay while the app runs and are gone after a page reload, which starts the
// mock data afresh (resetSeriesMocks() here does what the reload does). Keeping the order after
// a refresh is an FYP 2 check and is not tested here.
vi.mock('../../mocks/mockMode.js', () => ({ USE_MOCKS: true }));

// The second demo series in seriesMocks.js: episodes 1, 3 and 4.
const SECOND_SERIES = '6730f2c4d5e6f7a8b9c0d1e3';

function renderPage() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[`/series/${SECOND_SERIES}`]}>
        <Routes>
          <Route path="/series/:seriesId" element={<SeriesPage />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

async function renderLoadedPage() {
  const view = renderPage();
  await screen.findByRole('heading', { level: 1, name: '[Mock] Second demo series' });
  return view;
}

// "number title" of each row, as shown (the title button's screen-reader text left out).
function shownRows() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => {
      const [number, title] = within(row).getAllByRole('cell');
      return `${number.textContent} ${title.textContent.replace(/, rename episode \d+$/, '')}`;
    });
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

describe('Episode actions with the mock series module (FYP 1)', () => {
  it('moving an episode updates the order shown, kept in memory until a reload', async () => {
    const first = await renderLoadedPage();
    expect(shownRows()).toEqual(['1 [Mock] Pilot', '3 [Mock] Episode three', '4 (untitled)']);

    fireEvent.click(screen.getByRole('button', { name: 'Move episode 1 down' }));

    // The mock renumbers by position (I8): the gap closes.
    await waitFor(() =>
      expect(shownRows()).toEqual(['1 [Mock] Episode three', '2 [Mock] Pilot', '3 (untitled)']),
    );

    // Opening the page again while the app is still running shows the same order.
    first.unmount();
    const second = await renderLoadedPage();
    expect(shownRows()).toEqual(['1 [Mock] Episode three', '2 [Mock] Pilot', '3 (untitled)']);

    // A page reload starts the mock data afresh: the order resets (memory-only, Issue #21 D8).
    second.unmount();
    resetSeriesMocks();
    await renderLoadedPage();
    expect(shownRows()).toEqual(['1 [Mock] Pilot', '3 [Mock] Episode three', '4 (untitled)']);
  });

  it('adds, renames and deletes episodes', async () => {
    await renderLoadedPage();

    // + New episode: an untitled draft numbered highest + 1.
    fireEvent.click(screen.getByRole('button', { name: '+ New episode' }));
    await screen.findByText('Episode added');
    expect(shownRows()).toContain('5 (untitled)');

    // Rename it.
    fireEvent.click(screen.getByRole('button', { name: /rename episode 5$/ }));
    const field = screen.getByLabelText('Title of episode 5');
    fireEvent.change(field, { target: { value: '  Kite Festival  ' } });
    fireEvent.submit(field.form);
    await screen.findByText('Episode renamed');
    expect(shownRows()).toContain('5 Kite Festival');

    // Delete episode 3: the others keep their numbers.
    fireEvent.click(screen.getByRole('button', { name: 'Delete episode 3' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete episode 3?' });
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' })));
    await screen.findByText('Episode deleted');
    expect(shownRows()).toEqual(['1 [Mock] Pilot', '4 (untitled)', '5 Kite Festival']);
  });
});
