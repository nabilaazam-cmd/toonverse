
import { beforeEach, describe, expect, it } from 'vitest';
import {
  getDiscoverSeries,
  resetSeriesMocks,
} from './seriesMocks.js';

beforeEach(() => {
  resetSeriesMocks();
});

describe('Discover mock API', () => {
  it('returns 12 published series on the first page', async () => {
    const result = await getDiscoverSeries();

    expect(result.items).toHaveLength(12);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(12);
    expect(result.hasMore).toBe(true);
  });

  it('returns the remaining series on the second page', async () => {
    const result = await getDiscoverSeries({ page: 2 });

    expect(result.items).toHaveLength(1);
    expect(result.page).toBe(2);
    expect(result.hasMore).toBe(false);
  });

  it('does not include draft or unpublished episodes', async () => {
    const result = await getDiscoverSeries();
    const seriesIds = result.items.map((item) => item.series.id);

    expect(seriesIds).not.toContain('6730f2c4d5e6f7a8b9c0d1e2');
    expect(result.items.every((item) => item.publishedCount >= 1)).toBe(true);
  });

  it('sorts series by latest published episode, newest first', async () => {
    const result = await getDiscoverSeries();
    const dates = result.items.map(
      (item) => item.latestEpisode.publishedAt,
    );

    expect(dates).toEqual([...dates].sort((a, b) => b.localeCompare(a)));
  });

  it('supports a custom page size', async () => {
    const result = await getDiscoverSeries({ page: 1, limit: 6 });

    expect(result.items).toHaveLength(6);
    expect(result.limit).toBe(6);
    expect(result.hasMore).toBe(true);
  });

  it('rejects an invalid page number', async () => {
    await expect(
      getDiscoverSeries({ page: 0 }),
    ).rejects.toThrow();
  });

  it('rejects a limit greater than 24', async () => {
    await expect(
      getDiscoverSeries({ limit: 25 }),
    ).rejects.toThrow();
  });
});
