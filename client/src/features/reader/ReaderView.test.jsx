import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useParams } from 'react-router';
import { ApiRequestError } from '../../api/client.js';
import { getReadEpisode } from '../../api/read.js';
import ReaderView, { episodeHeading } from './ReaderView.jsx';

vi.mock('../../api/read.js', () => ({
  getReadEpisode: vi.fn(),
}));

// The Favorite button (Task 10.14) has its own tests in FavoriteButton.test.jsx. Here a
// stand-in shows which series it was given, so the Reader view can be tested without a login.
vi.mock('./FavoriteButton.jsx', () => ({
  default: ({ seriesId }) => <span data-testid="favorite-button">{seriesId}</span>,
}));

const SERIES_ID = '6730f2c4d5e6f7a8b9c0d1e2';
const EPISODE_ID = '6730f3e6f7a8b9c0d1e2f3a4';

function answer({ images = ['/p1.png', '/p2.png', '/p3.png'], previous = null, next = null } = {}) {
  return {
    episode: {
      id: EPISODE_ID,
      series: SERIES_ID,
      number: 2,
      title: 'Flour and Moonlight',
      publishedAt: '2026-11-14T12:00:00.000Z',
    },
    images,
    previousEpisodeId: previous,
    nextEpisodeId: next,
  };
}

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

// Other pages, so the tests can see where a link goes.
function SeriesStub() {
  return <p>Series page {useParams().seriesId}</p>;
}

function renderReader(episodeId = EPISODE_ID) {
  return render(
    <MemoryRouter initialEntries={[`/read/episodes/${episodeId}`]}>
      <Routes>
        <Route path="/read/episodes/:episodeId" element={<ReaderView />} />
        <Route path="/read/series/:seriesId" element={<SeriesStub />} />
        <Route path="/" element={<p>Discover page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function renderLoaded(loaded = answer()) {
  getReadEpisode.mockResolvedValue(loaded);
  renderReader();
  await act(async () => {});
}

let scrollTo;

beforeEach(() => {
  vi.resetAllMocks();
  // jsdom has no scrolling; the page calls window.scrollTo when an episode opens.
  scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => {
  scrollTo.mockRestore();
});

describe('ReaderView loading', () => {
  it('shows a spinner until the episode arrives, for the id in the address', async () => {
    const request = deferred();
    getReadEpisode.mockReturnValue(request.promise);
    renderReader();

    expect(screen.getByRole('status').textContent).toContain('Loading the episode');
    expect(getReadEpisode).toHaveBeenCalledWith(EPISODE_ID);

    await act(async () => request.resolve(answer()));

    expect(screen.queryByRole('status')).toBeNull();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Ep. 2 · Flour and Moonlight' }),
    ).toBeTruthy();
  });

  it('starts at the top of the page', async () => {
    await renderLoaded();

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });
});

describe('ReaderView episode', () => {
  it('shows the panel images in order, lazily loaded, full width', async () => {
    await renderLoaded();

    const images = screen.getAllByRole('img');
    expect(images.map((image) => image.getAttribute('src'))).toEqual([
      '/p1.png',
      '/p2.png',
      '/p3.png',
    ]);
    expect(images.map((image) => image.getAttribute('alt'))).toEqual([
      'Panel 1 of 3',
      'Panel 2 of 3',
      'Panel 3 of 3',
    ]);
    for (const image of images) {
      expect(image.getAttribute('loading')).toBe('lazy');
      expect(image.className).toContain('w-full');
    }
  });

  it('keeps the reading column at most 800 px wide', async () => {
    await renderLoaded();

    expect(screen.getAllByRole('img')[0].closest('.max-w-\\[800px\\]')).toBeTruthy();
  });

  it('shows all 20 panels of a 20-panel episode', async () => {
    await renderLoaded(
      answer({ images: Array.from({ length: 20 }, (_, index) => `/p${index + 1}.png`) }),
    );

    expect(screen.getAllByRole('img')).toHaveLength(20);
    expect(screen.getByRole('img', { name: 'Panel 20 of 20' })).toBeTruthy();
  });

  it('says so when the episode has no panels', async () => {
    await renderLoaded(answer({ images: [] }));

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('This episode has no panels to show.')).toBeTruthy();
  });

  it('goes back to the series with "Back to series"', async () => {
    await renderLoaded();

    fireEvent.click(screen.getByRole('link', { name: /Back to series/ }));

    expect(screen.getByText(`Series page ${SERIES_ID}`)).toBeTruthy();
  });

  it("shows the Favorite button for the episode's series (Task 10.14)", async () => {
    await renderLoaded();

    expect(screen.getByTestId('favorite-button').textContent).toBe(SERIES_ID);
  });
});

describe('ReaderView Previous and Next', () => {
  it('links to the previous and next episodes when both exist', async () => {
    await renderLoaded(answer({ previous: 'prev-id', next: 'next-id' }));

    const nav = screen.getByRole('navigation', { name: 'Episodes' });
    expect(
      within(nav)
        .getByRole('link', { name: /Previous/ })
        .getAttribute('href'),
    ).toBe('/read/episodes/prev-id');
    expect(within(nav).getByRole('link', { name: /Next/ }).getAttribute('href')).toBe(
      '/read/episodes/next-id',
    );
  });

  it('disables Previous on the first episode and Next on the last', async () => {
    await renderLoaded(answer({ previous: null, next: null }));

    const nav = screen.getByRole('navigation', { name: 'Episodes' });
    expect(within(nav).queryByRole('link')).toBeNull();
    expect(within(nav).getByRole('button', { name: /Previous/ }).disabled).toBe(true);
    expect(within(nav).getByRole('button', { name: /Next/ }).disabled).toBe(true);
  });

  it('opens the next episode in place, loading it and starting at the top', async () => {
    getReadEpisode.mockResolvedValueOnce(answer({ next: 'next-id' })).mockResolvedValueOnce({
      ...answer({ previous: EPISODE_ID }),
      episode: { ...answer().episode, id: 'next-id', number: 3, title: 'The Visitor' },
    });
    renderReader();
    await act(async () => {});

    fireEvent.click(screen.getByRole('link', { name: /Next/ }));
    await act(async () => {});

    expect(getReadEpisode).toHaveBeenLastCalledWith('next-id');
    expect(screen.getByRole('heading', { level: 1, name: 'Ep. 3 · The Visitor' })).toBeTruthy();
    expect(scrollTo).toHaveBeenCalledTimes(2);
  });
});

describe('ReaderView not available', () => {
  it.each([
    ['a missing, draft or unpublished episode (404)', apiError(404, 'NOT_FOUND')],
    ['a badly formatted id (400)', apiError(400, 'VALIDATION_ERROR')],
  ])('shows "Episode not available" for %s, with a way back to Discover', async (_case, error) => {
    getReadEpisode.mockRejectedValue(error);
    renderReader();
    await act(async () => {});

    expect(screen.getByRole('heading', { level: 1, name: 'Episode not available' })).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'Back to Discover' }));
    expect(screen.getByText('Discover page')).toBeTruthy();
  });
});

describe('ReaderView error', () => {
  it('shows an error and loads again with "Try again"', async () => {
    getReadEpisode
      .mockRejectedValueOnce(apiError(500, 'INTERNAL_ERROR'))
      .mockResolvedValueOnce(answer());
    renderReader();
    await act(async () => {});

    expect(screen.getByRole('alert').textContent).toContain("Couldn't load this episode.");

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await act(async () => {});

    expect(getReadEpisode).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getAllByRole('img')).toHaveLength(3);
  });

  it('treats a network failure (no error code) as an error, not as not available', async () => {
    getReadEpisode.mockRejectedValue(new TypeError('Failed to fetch'));
    renderReader();
    await act(async () => {});

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Episode not available' })).toBeNull();
  });
});

describe('episodeHeading', () => {
  it('shows the number and the title', () => {
    expect(episodeHeading({ number: 1, title: 'The First Night' })).toBe('Ep. 1 · The First Night');
  });

  it('shows only the number when the episode has no title', () => {
    expect(episodeHeading({ number: 4, title: '' })).toBe('Ep. 4');
  });
});
