import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router';
import { getReadSeries } from '../../api/read.js';
import SeriesReaderPage from './SeriesReaderPage.jsx';

vi.mock('../../api/read.js', () => ({
  getReadSeries: vi.fn(),
}));

const mockSeriesData = {
  series: {
    id: 'series-123',
    title: 'Moonlit Bakery',
    description: 'A baker who opens her shop at night.',
    creator: {
      id: 'creator-1',
      name: 'Ayesha Khan',
    },
  },
  episodes: [
    {
      id: 'episode-1',
      number: 1,
      title: 'The First Night',
      publishedAt: '2026-12-11T00:00:00.000Z',
    },
    {
      id: 'episode-2',
      number: 2,
      title: 'After Midnight',
      publishedAt: '2026-12-12T00:00:00.000Z',
    },
  ],
};

function renderSeriesReader() {
  return render(
    <MemoryRouter initialEntries={['/read/series/series-123']}>
      <Routes>
        <Route
          path="/read/series/:seriesId"
          element={<SeriesReaderPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('SeriesReaderPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows a loading message while the series is loading', () => {
    getReadSeries.mockReturnValue(new Promise(() => {}));

    renderSeriesReader();

    expect(screen.getByRole('status').textContent).toContain(
      'Loading series...',
    );
  });

  it('displays the series details and published episodes', async () => {
    getReadSeries.mockResolvedValue(mockSeriesData);

    renderSeriesReader();

    expect(
      await screen.findByRole('heading', { name: 'Moonlit Bakery' }),
    ).toBeTruthy();

    expect(screen.getByText('A baker who opens her shop at night.')).toBeTruthy();
    expect(screen.getByText('Ayesha Khan')).toBeTruthy();
    expect(screen.getByText('The First Night')).toBeTruthy();
    expect(screen.getByText('After Midnight')).toBeTruthy();
    expect(screen.getByText('2 published episodes')).toBeTruthy();

    expect(getReadSeries).toHaveBeenCalledWith('series-123');
  });

  it('links each episode to its public reader route', async () => {
    getReadSeries.mockResolvedValue(mockSeriesData);

    renderSeriesReader();

    const links = await screen.findAllByRole('link', {
      name: 'Read episode',
    });

    expect(links).toHaveLength(2);
    expect(links[0].getAttribute('href')).toBe(
      '/read/episodes/episode-1',
    );
    expect(links[1].getAttribute('href')).toBe(
      '/read/episodes/episode-2',
    );
  });

  it('shows an error and allows the user to retry', async () => {
    getReadSeries
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce(mockSeriesData);

    renderSeriesReader();

    expect(
      (await screen.findByRole('alert')).textContent,
    ).toContain('Network error');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('heading', { name: 'Moonlit Bakery' }),
    ).toBeTruthy();

    expect(getReadSeries).toHaveBeenCalledTimes(2);
  });

  it('shows an empty state when there are no published episodes', async () => {
    getReadSeries.mockResolvedValue({
      ...mockSeriesData,
      episodes: [],
    });

    renderSeriesReader();

    expect(
      await screen.findByRole('heading', {
        name: 'No published episodes',
      }),
    ).toBeTruthy();
  });
});