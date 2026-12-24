import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { ApiRequestError } from '../../api/client.js';
import { getReadSeries } from '../../api/read.js';
import SeriesReaderPage, { formatEpisodeDate } from './SeriesReaderPage.jsx';

vi.mock('../../api/read.js', () => ({
  getReadSeries: vi.fn(),
}));

// The Favorite button (Task 10.14) has its own tests in FavoriteButton.test.jsx. Here a
// stand-in shows which series it was given, so this page can be tested without a login.
vi.mock('./FavoriteButton.jsx', () => ({
  default: ({ seriesId }) => <span data-testid="favorite-button">{seriesId}</span>,
}));

const SERIES_ID = '6730f2c4d5e6f7a8b9c0d1e2';

// Dates at midday UTC, so they fall on the same day in every time zone the tests may run in.
const ANSWER = {
  series: {
    id: SERIES_ID,
    title: 'Moonlit Bakery',
    description: 'A baker who can only open her shop at night.',
    creator: { id: '6730f1a2b3c4d5e6f7a8b9c0', name: 'Ayesha Khan' },
  },
  episodes: [
    { id: 'e1', number: 1, title: 'The First Night', publishedAt: '2026-11-13T12:00:00.000Z' },
    { id: 'e2', number: 2, title: 'Flour and Moonlight', publishedAt: '2026-11-14T12:00:00.000Z' },
    { id: 'e4', number: 4, title: 'The Visitor', publishedAt: '2026-11-15T12:00:00.000Z' },
  ],
};

function apiError(status, code) {
  return new ApiRequestError({ status, code, message: 'Error', details: null, data: null });
}

function deferred() {
  let resolve;
  const promise = new Promise((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function renderReader(seriesId = SERIES_ID) {
  return render(
    <MemoryRouter initialEntries={[`/read/series/${seriesId}`]}>
      <Routes>
        <Route path="/read/series/:seriesId" element={<SeriesReaderPage />} />
        <Route path="/" element={<p>Discover page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function renderLoaded(answer = ANSWER) {
  getReadSeries.mockResolvedValue(answer);
  renderReader();
  await act(async () => {});
}

function episodeRows() {
  const list = screen.getByRole('list');
  return within(list)
    .getAllByRole('listitem')
    .map((row) => row.textContent);
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('SeriesReaderPage loading', () => {
  it('shows a spinner until the series arrives, for the id in the address', async () => {
    const request = deferred();
    getReadSeries.mockReturnValue(request.promise);
    renderReader();

    expect(screen.getByRole('status').textContent).toContain('Loading the series');
    expect(getReadSeries).toHaveBeenCalledWith(SERIES_ID);

    await act(async () => request.resolve(ANSWER));

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Moonlit Bakery' })).toBeTruthy();
  });
});

describe('SeriesReaderPage series details', () => {
  it('shows the title, creator, description and the Episodes heading', async () => {
    await renderLoaded();

    expect(screen.getByRole('heading', { level: 1, name: 'Moonlit Bakery' })).toBeTruthy();
    expect(screen.getByText('by Ayesha Khan')).toBeTruthy();
    expect(screen.getByText('A baker who can only open her shop at night.')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Episodes' })).toBeTruthy();
  });

  it('lists the episodes in the order the API gives, with number, title and date', async () => {
    await renderLoaded();

    expect(episodeRows()).toEqual([
      'Ep. 1The First Night13 Nov',
      'Ep. 2Flour and Moonlight14 Nov',
      'Ep. 4The Visitor15 Nov',
    ]);
  });

  it('links each episode row to its Reader view (Task 10.11)', async () => {
    await renderLoaded();

    const links = within(screen.getByRole('list')).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/read/episodes/e1',
      '/read/episodes/e2',
      '/read/episodes/e4',
    ]);
  });

  it('labels an episode without a title as untitled', async () => {
    await renderLoaded({
      ...ANSWER,
      episodes: [{ id: 'e1', number: 1, title: '', publishedAt: '2026-11-13T12:00:00.000Z' }],
    });

    expect(episodeRows()).toEqual(['Ep. 1(untitled)13 Nov']);
  });

  it('leaves the description out when the series has none', async () => {
    await renderLoaded({ ...ANSWER, series: { ...ANSWER.series, description: '' } });

    expect(screen.getByText('by Ayesha Khan')).toBeTruthy();
    expect(screen.queryByText('A baker who can only open her shop at night.')).toBeNull();
  });

  it('shows the Favorite button for this series (Task 10.14)', async () => {
    await renderLoaded();

    expect(screen.getByTestId('favorite-button').textContent).toBe(SERIES_ID);
  });
});

describe('SeriesReaderPage not found', () => {
  it.each([
    ['a missing or unpublished series (404)', apiError(404, 'NOT_FOUND')],
    ['a badly formatted id (400)', apiError(400, 'VALIDATION_ERROR')],
  ])('shows "Series not found" for %s, with a way back to Discover', async (_case, error) => {
    getReadSeries.mockRejectedValue(error);
    renderReader();
    await act(async () => {});

    expect(screen.getByRole('heading', { level: 1, name: 'Series not found' })).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'Back to Discover' }));
    expect(screen.getByText('Discover page')).toBeTruthy();
  });
});

describe('SeriesReaderPage error', () => {
  it('shows an error and loads again with "Try again"', async () => {
    getReadSeries
      .mockRejectedValueOnce(apiError(500, 'INTERNAL_ERROR'))
      .mockResolvedValueOnce(ANSWER);
    renderReader();
    await act(async () => {});

    expect(screen.getByRole('alert').textContent).toContain("Couldn't load this series.");
    expect(screen.queryByRole('heading', { name: 'Series not found' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await act(async () => {});

    expect(getReadSeries).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Moonlit Bakery' })).toBeTruthy();
  });

  it('treats a network failure (no error code) as an error, not as not found', async () => {
    getReadSeries.mockRejectedValue(new TypeError('Failed to fetch'));
    renderReader();
    await act(async () => {});

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});

describe('formatEpisodeDate', () => {
  it('shows the day and the short month, as in wireframe 09', () => {
    expect(formatEpisodeDate('2026-11-13T12:00:00.000Z')).toBe('13 Nov');
  });

  it('shows nothing for an unreadable date', () => {
    expect(formatEpisodeDate('not a date')).toBe('');
  });
});
