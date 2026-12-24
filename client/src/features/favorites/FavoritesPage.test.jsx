import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useParams } from 'react-router';
import { ApiRequestError } from '../../api/client.js';
import { listFavorites } from '../../api/favorites.js';
import FavoritesPage from './FavoritesPage.jsx';

vi.mock('../../api/favorites.js', () => ({
  listFavorites: vi.fn(),
}));

function item(
  id,
  title,
  { latestTitle = 'The First Night', count = 1, creator = 'Ayesha Khan' } = {},
) {
  return {
    series: { id, title, description: 'A description.' },
    creator: { id: 'c1', name: creator },
    latestEpisode: {
      id: `e-${id}`,
      number: 2,
      title: latestTitle,
      publishedAt: '2026-12-01T12:00:00.000Z',
    },
    publishedCount: count,
    favoritedAt: '2026-12-24T10:00:00.000Z',
  };
}

function deferred() {
  let resolve;
  const promise = new Promise((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function SeriesStub() {
  return <p>Series page {useParams().seriesId}</p>;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/favorites']}>
      <Routes>
        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="/read/series/:seriesId" element={<SeriesStub />} />
        <Route path="/" element={<p>Discover page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function renderLoaded(favorites) {
  listFavorites.mockResolvedValue({ favorites });
  renderPage();
  await act(async () => {});
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('FavoritesPage', () => {
  it('shows a spinner until the list arrives', async () => {
    const request = deferred();
    listFavorites.mockReturnValue(request.promise);
    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Favorites' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Loading your favorites');

    await act(async () => request.resolve({ favorites: [] }));

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('lists the favorites in the order the API gives (newest first)', async () => {
    await renderLoaded([item('s2', 'Newest'), item('s1', 'Older')]);

    const entries = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(entries.map((entry) => within(entry).getByRole('heading').textContent)).toEqual([
      'Newest',
      'Older',
    ]);
  });

  it('shows the title as a link, the creator, the latest episode and the count', async () => {
    await renderLoaded([
      item('s1', 'Moonlit Bakery', { latestTitle: 'Flour and Moonlight', count: 3 }),
    ]);

    const entry = within(screen.getByRole('list')).getByRole('listitem');
    expect(within(entry).getByRole('link', { name: 'Moonlit Bakery' }).getAttribute('href')).toBe(
      '/read/series/s1',
    );
    expect(within(entry).getByText('by Ayesha Khan')).toBeTruthy();
    expect(within(entry).getByText('Latest: Ep. 2, Flour and Moonlight')).toBeTruthy();
    expect(within(entry).getByText('3 published episodes')).toBeTruthy();
  });

  it('says "1 published episode" and "Ep. N" for an untitled latest episode', async () => {
    await renderLoaded([item('s1', 'One', { latestTitle: '', count: 1 })]);

    expect(screen.getByText('Latest: Ep. 2')).toBeTruthy();
    expect(screen.getByText('1 published episode')).toBeTruthy();
  });

  it('opens the series reader from a title', async () => {
    await renderLoaded([item('s1', 'Moonlit Bakery')]);

    fireEvent.click(screen.getByRole('link', { name: 'Moonlit Bakery' }));

    expect(screen.getByText('Series page s1')).toBeTruthy();
  });

  it('shows "No favorites yet." with a link to Discover when the list is empty', async () => {
    await renderLoaded([]);

    expect(screen.getByText('No favorites yet.')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();

    fireEvent.click(screen.getByRole('link', { name: 'Browse Discover' }));
    expect(screen.getByText('Discover page')).toBeTruthy();
  });

  it('shows an error and loads again with "Try again"', async () => {
    listFavorites
      .mockRejectedValueOnce(
        new ApiRequestError({ status: 500, code: 'INTERNAL_ERROR', message: 'Error' }),
      )
      .mockResolvedValueOnce({ favorites: [item('s1', 'Moonlit Bakery')] });
    renderPage();
    await act(async () => {});

    expect(screen.getByRole('alert').textContent).toContain("Couldn't load your favorites.");

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await act(async () => {});

    expect(listFavorites).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('link', { name: 'Moonlit Bakery' })).toBeTruthy();
  });
});
