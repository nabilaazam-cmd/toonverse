
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { getDiscoverSeries } from '../../api/read.js';
import DiscoverPage from './DiscoverPage.jsx';

vi.mock('../../api/read.js', () => ({
  getDiscoverSeries: vi.fn(),
}));

function deferred() {
  let resolve;
  let reject;

  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

const FIRST_SERIES = {
  series: {
    id: 'series000000000000000001',
    title: 'Moonlit Bakery',
    description: 'A baker who opens her shop at night.',
  },
  creator: {
    id: 'creator0000000000000001',
    name: 'Ayesha Khan',
  },
  latestEpisode: {
    id: 'episode0000000000000001',
    number: 1,
    title: 'The First Night',
    publishedAt: '2026-12-11T12:00:00.000Z',
  },
  publishedCount: 3,
};

const SECOND_SERIES = {
  ...FIRST_SERIES,
  series: {
    ...FIRST_SERIES.series,
    id: 'series000000000000000002',
    title: 'Paper Kites',
  },
  creator: {
    id: 'creator0000000000000002',
    name: 'Sara Ali',
  },
};

function response(items = [FIRST_SERIES], page = 1, hasMore = false) {
  return {
    items,
    page,
    limit: 12,
    hasMore,
  };
}

function renderDiscover() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<DiscoverPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function renderLoadedDiscover(items = [FIRST_SERIES]) {
  getDiscoverSeries.mockResolvedValue(response(items));
  renderDiscover();
  await act(async () => {});
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('DiscoverPage hero and loading', () => {
  it('shows the visitor hero and a disabled Coming soon button', () => {
    getDiscoverSeries.mockReturnValue(new Promise(() => {}));
    renderDiscover();

    expect(
      screen.getByRole('heading', {
        name: 'Discover your next favourite story.',
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('button', {
        name: /Create a comic.*Coming soon/,
      }).disabled,
    ).toBe(true);
  });

  it('links to the canvas sandbox, also while the webcomics are loading', () => {
    getDiscoverSeries.mockReturnValue(new Promise(() => {}));
    renderDiscover();

    const link = screen.getByRole('link', { name: 'Try the canvas (sandbox)' });
    expect(link.getAttribute('href')).toBe('/sandbox');
  });

  it('shows loading until the first page arrives', async () => {
    const request = deferred();
    getDiscoverSeries.mockReturnValue(request.promise);
    renderDiscover();

    expect(screen.getByRole('status').textContent).toContain(
      'Loading webcomics',
    );
    expect(screen.queryByRole('article')).toBeNull();

    await act(async () => request.resolve(response()));

    expect(screen.queryByRole('status')).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Moonlit Bakery' }),
    ).toBeTruthy();

    expect(getDiscoverSeries).toHaveBeenCalledWith({
      page: 1,
      limit: 12,
    });
  });
});

describe('DiscoverPage series cards', () => {
  it('shows series title, creator, latest episode and published count', async () => {
    await renderLoadedDiscover();

    expect(
      screen.getByRole('heading', { name: 'Moonlit Bakery' }),
    ).toBeTruthy();
    expect(screen.getByText('Ayesha Khan')).toBeTruthy();
    expect(screen.getByText('The First Night')).toBeTruthy();
    expect(screen.getByText('3 published')).toBeTruthy();
  });

  it('links each series title to its series reader page', async () => {
    await renderLoadedDiscover([FIRST_SERIES, SECOND_SERIES]);

    expect(screen.getByRole('link', { name: 'Moonlit Bakery' }).getAttribute('href')).toBe(
      '/read/series/series000000000000000001',
    );
    expect(screen.getByRole('link', { name: 'Paper Kites' }).getAttribute('href')).toBe(
      '/read/series/series000000000000000002',
    );
  });

  it('shows all cards returned by the API', async () => {
    await renderLoadedDiscover([FIRST_SERIES, SECOND_SERIES]);

    expect(
      screen.getByRole('heading', { name: 'Moonlit Bakery' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Paper Kites' }),
    ).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });
});

describe('DiscoverPage empty state', () => {
  it('shows the empty state when no published series exist', async () => {
    await renderLoadedDiscover([]);

    expect(screen.getByText('No webcomics yet')).toBeTruthy();
    expect(screen.queryByRole('article')).toBeNull();
  });
});

describe('DiscoverPage error state', () => {
  it('shows an error and retries the first page', async () => {
    getDiscoverSeries
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce(response());

    renderDiscover();

    await act(async () => {});

    expect(screen.getByRole('alert').textContent).toContain(
      "We couldn't load the webcomics.",
    );

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await act(async () => {});

    expect(getDiscoverSeries).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole('heading', { name: 'Moonlit Bakery' }),
    ).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('DiscoverPage pagination', () => {
  it('loads the next page and appends its cards', async () => {
    getDiscoverSeries
      .mockResolvedValueOnce(response([FIRST_SERIES], 1, true))
      .mockResolvedValueOnce(response([SECOND_SERIES], 2, false));

    await renderLoadedDiscover([FIRST_SERIES]);

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));

    await act(async () => {});

    expect(getDiscoverSeries).toHaveBeenNthCalledWith(2, {
      page: 2,
      limit: 12,
    });
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(
      screen.getByRole('heading', { name: 'Paper Kites' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('allows retrying when loading the next page fails', async () => {
    getDiscoverSeries
      .mockResolvedValueOnce(response([FIRST_SERIES], 1, true))
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce(response([SECOND_SERIES], 2, false));

    await renderLoadedDiscover([FIRST_SERIES]);

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));

    await act(async () => {});

    expect(screen.getByRole('alert').textContent).toContain(
      "More webcomics couldn't be loaded.",
    );
    expect(screen.getByRole('article')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }));

    await act(async () => {});

    expect(getDiscoverSeries).toHaveBeenCalledTimes(3);
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
