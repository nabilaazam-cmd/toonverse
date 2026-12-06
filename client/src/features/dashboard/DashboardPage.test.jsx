import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { ApiRequestError } from '../../api/client.js';
import { listMySeries } from '../../api/series.js';
import DashboardPage from './DashboardPage.jsx';

// Tests for the Dashboard page (Task 4.11): loading, the series cards, the empty state, the
// error state with "Try again", the three card links, and the disabled create buttons.
// The series API module is replaced by test functions, so no request leaves the test.
vi.mock('../../api/series.js', () => ({
  listMySeries: vi.fn(),
  createSeries: vi.fn(),
  getSeries: vi.fn(),
  updateSeries: vi.fn(),
  deleteSeries: vi.fn(),
}));

const HOUR = 60 * 60 * 1000;

function hoursAgo(hours) {
  return new Date(Date.now() - hours * HOUR).toISOString();
}

// The two demo series, shaped like GET /api/series/mine returns them (and like the mock data
// in seriesMocks.js), with recent dates so the "Updated ..." wording is predictable.
const MOONLIT_BAKERY = {
  id: '6730f2c4d5e6f7a8b9c0d1e2',
  creator: '6730f1a2b3c4d5e6f7a8b9c0',
  title: 'Moonlit Bakery',
  description: 'A baker who can only open her shop at night.',
  createdAt: hoursAgo(50),
  updatedAt: hoursAgo(2),
  episodeCount: 2,
  lastEditedEpisode: {
    id: '6730f3e6f7a8b9c0d1e2f3a4',
    number: 1,
    title: '',
    lastSavedAt: hoursAgo(1),
  },
};

const SECOND_SERIES = {
  id: '6730f2c4d5e6f7a8b9c0d1e3',
  creator: '6730f1a2b3c4d5e6f7a8b9c0',
  title: '[Mock] Second demo series',
  description: 'Placeholder demo content for mock mode only.',
  createdAt: hoursAgo(100),
  updatedAt: hoursAgo(30),
  episodeCount: 3,
  lastEditedEpisode: {
    id: '6730f7d1e2f3a4b5c6d7e8f9',
    number: 3,
    title: '[Mock] Episode three',
    lastSavedAt: hoursAgo(29),
  },
};

// A series with episodes, none of them saved yet.
const UNSAVED_SERIES = {
  ...SECOND_SERIES,
  id: '6730f2c4d5e6f7a8b9c0d1e4',
  title: 'Paper Kites',
  episodeCount: 1,
  lastEditedEpisode: null,
};

// A series with no episodes.
const EMPTY_SERIES = {
  ...SECOND_SERIES,
  id: '6730f2c4d5e6f7a8b9c0d1e5',
  title: 'City of Lanterns',
  episodeCount: 0,
  lastEditedEpisode: null,
};

// A promise the test resolves or rejects itself, to hold the page in its loading state.
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

// Shows where a link led, so a click can be checked without the real pages.
function LocationTarget({ name }) {
  return <p>Arrived at {name}</p>;
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Routes>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/series/:id" element={<LocationTarget name="series" />} />
        <Route path="/episodes/:id/notes" element={<LocationTarget name="notes" />} />
      </Routes>
    </MemoryRouter>,
  );
}

// Renders the page and lets listMySeries() finish.
async function renderLoadedDashboard() {
  renderDashboard();
  await act(async () => {});
}

function cardFor(title) {
  return screen.getByRole('heading', { name: title }).closest('li');
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('DashboardPage loading', () => {
  it('shows a loading indicator until the series arrive', async () => {
    const request = deferred();
    listMySeries.mockReturnValue(request.promise);
    renderDashboard();

    expect(screen.getByRole('status').textContent).toContain('Loading your series');
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.queryByText('You have no series yet.')).toBeNull();

    await act(async () => request.resolve([MOONLIT_BAKERY]));

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Moonlit Bakery' })).toBeTruthy();
    expect(listMySeries).toHaveBeenCalledTimes(1);
  });

  it('closing during loading causes no errors', async () => {
    const request = deferred();
    listMySeries.mockReturnValue(request.promise);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount } = renderDashboard();

    unmount();
    await act(async () => request.resolve([MOONLIT_BAKERY]));

    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});

describe('DashboardPage with series', () => {
  it("shows the demo user's two series with episode count and last update", async () => {
    listMySeries.mockResolvedValue([MOONLIT_BAKERY, SECOND_SERIES]);
    await renderLoadedDashboard();

    expect(screen.getByRole('heading', { name: 'My series', level: 1 })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);

    const bakery = cardFor('Moonlit Bakery');
    expect(within(bakery).getByText(/2 episodes · Updated/)).toBeTruthy();
    expect(within(bakery).getByText('2 hours ago').getAttribute('dateTime')).toBe(
      MOONLIT_BAKERY.updatedAt,
    );

    const second = cardFor('[Mock] Second demo series');
    expect(within(second).getByText(/3 episodes · Updated/)).toBeTruthy();
    expect(within(second).getByText('yesterday')).toBeTruthy();

    expect(screen.queryByText('You have no series yet.')).toBeNull();
  });

  it('keeps the order the API returns', async () => {
    // The older series first on purpose: the page must not re-sort the list.
    listMySeries.mockResolvedValue([SECOND_SERIES, MOONLIT_BAKERY]);
    await renderLoadedDashboard();

    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(titles).toEqual(['[Mock] Second demo series', 'Moonlit Bakery']);
  });

  it('links Continue to the notes of the last edited episode', async () => {
    listMySeries.mockResolvedValue([MOONLIT_BAKERY]);
    await renderLoadedDashboard();

    const link = within(cardFor('Moonlit Bakery')).getByRole('link', {
      name: 'Continue: Episode 1',
    });
    expect(link.getAttribute('href')).toBe('/episodes/6730f3e6f7a8b9c0d1e2f3a4/notes');
    // Screen readers also hear which series the link belongs to.
    expect(document.getElementById(link.getAttribute('aria-describedby')).textContent).toBe(
      'Moonlit Bakery',
    );

    fireEvent.click(link);
    expect(screen.getByText('Arrived at notes')).toBeTruthy();
  });

  it('shows Open series when there are episodes but none has been saved', async () => {
    listMySeries.mockResolvedValue([UNSAVED_SERIES]);
    await renderLoadedDashboard();

    const card = cardFor('Paper Kites');
    expect(within(card).getByText(/1 episode · Updated/)).toBeTruthy();
    expect(within(card).queryByRole('link', { name: /Continue/ })).toBeNull();
    const link = within(card).getByRole('link', { name: 'Open series' });
    expect(link.getAttribute('href')).toBe('/series/6730f2c4d5e6f7a8b9c0d1e4');

    fireEvent.click(link);
    expect(screen.getByText('Arrived at series')).toBeTruthy();
  });

  it('shows Add the first episode when the series has no episodes', async () => {
    listMySeries.mockResolvedValue([EMPTY_SERIES]);
    await renderLoadedDashboard();

    const card = cardFor('City of Lanterns');
    expect(within(card).getByText(/0 episodes · Updated/)).toBeTruthy();
    const link = within(card).getByRole('link', { name: 'Add the first episode' });
    expect(link.getAttribute('href')).toBe('/series/6730f2c4d5e6f7a8b9c0d1e5');
  });

  it('shows + New series disabled until the Create Series modal exists', async () => {
    listMySeries.mockResolvedValue([MOONLIT_BAKERY, SECOND_SERIES]);
    await renderLoadedDashboard();

    expect(screen.getByRole('button', { name: '+ New series' }).disabled).toBe(true);
  });
});

describe('DashboardPage empty state', () => {
  it('shows the empty state with a disabled Create your first series button', async () => {
    listMySeries.mockResolvedValue([]);
    await renderLoadedDashboard();

    expect(screen.getByText('You have no series yet.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create your first series' }).disabled).toBe(true);
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.queryByRole('button', { name: '+ New series' })).toBeNull();
  });
});

describe('DashboardPage error state', () => {
  it('shows the error and loads the list again on Try again', async () => {
    listMySeries.mockRejectedValueOnce(
      new ApiRequestError({ status: 0, code: 'NETWORK_ERROR', message: 'Network error.' }),
    );
    await renderLoadedDashboard();

    expect(screen.getByRole('alert').textContent).toBe("Couldn't load your series.");
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.queryByText('You have no series yet.')).toBeNull();

    const retry = deferred();
    listMySeries.mockReturnValueOnce(retry.promise);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    // While the second attempt runs, the loading indicator replaces the error.
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('Loading your series');

    await act(async () => retry.resolve([MOONLIT_BAKERY, SECOND_SERIES]));

    expect(listMySeries).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});
