import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { login, logout } from './authMocks.js';
import { getDiscoverSeries, getReadSeries, resetSeriesMocks } from './seriesMocks.js';

// The mock of GET /api/read/series/:seriesId (Task 10.10, docs/api.md "Public reading").
// The seed data in seriesMocks.js has:
//   - Moonlit Bakery: two draft episodes and nothing published;
//   - the second demo series: episode 1 published, episode 3 unpublished (it still has a
//     publishedAt date from when it was published) and episode 4 a draft;
//   - 12 Discover-only demo series, each with one published episode.

const MOONLIT = '6730f2c4d5e6f7a8b9c0d1e2';
const SECOND_SERIES = '6730f2c4d5e6f7a8b9c0d1e3';
const PILOT = '6730f6c0d1e2f3a4b5c6d7e8';
const UNPUBLISHED_EPISODE = '6730f7d1e2f3a4b5c6d7e8f9';
const DRAFT_EPISODE = '6730f8e2f3a4b5c6d7e8f9a0';

beforeEach(() => {
  resetSeriesMocks();
});

afterEach(async () => {
  await logout();
});

describe('Series reader mock: what is listed', () => {
  it('returns the series with its creator and only the published episode', async () => {
    await expect(getReadSeries(SECOND_SERIES)).resolves.toEqual({
      series: {
        id: SECOND_SERIES,
        title: '[Mock] Second demo series',
        description: 'Placeholder demo content for mock mode only.',
        creator: { id: '6730f1a2b3c4d5e6f7a8b9c0', name: 'Ayesha Khan' },
      },
      episodes: [
        {
          id: PILOT,
          number: 1,
          title: '[Mock] Pilot',
          publishedAt: '2026-11-09T10:00:00.000Z',
        },
      ],
    });
  });

  it('never lists a draft or an unpublished episode, even one with a publishedAt date', async () => {
    const { episodes } = await getReadSeries(SECOND_SERIES);
    const ids = episodes.map((episode) => episode.id);

    expect(ids).not.toContain(UNPUBLISHED_EPISODE);
    expect(ids).not.toContain(DRAFT_EPISODE);
  });

  it('lists the published episodes in number order', async () => {
    const { episodes } = await getReadSeries(SECOND_SERIES);
    const numbers = episodes.map((episode) => episode.number);

    expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
  });

  it('returns only the public fields', async () => {
    const { series, episodes } = await getReadSeries(SECOND_SERIES);

    expect(Object.keys(series).sort()).toEqual(['creator', 'description', 'id', 'title']);
    for (const episode of episodes) {
      expect(Object.keys(episode).sort()).toEqual(['id', 'number', 'publishedAt', 'title']);
    }
  });

  it('gives copies, so changing an answer changes nothing in the mock', async () => {
    const first = await getReadSeries(SECOND_SERIES);
    first.series.title = 'Changed';
    first.episodes[0].title = 'Changed';

    const second = await getReadSeries(SECOND_SERIES);
    expect(second.series.title).toBe('[Mock] Second demo series');
    expect(second.episodes[0].title).toBe('[Mock] Pilot');
  });
});

describe('Series reader mock: who can read', () => {
  it('works for a guest (nobody logged in)', async () => {
    await logout();

    const { episodes } = await getReadSeries(SECOND_SERIES);
    expect(episodes.map((episode) => episode.id)).toEqual([PILOT]);
  });

  it('shows the owner the same public list, without drafts', async () => {
    await login({ email: 'ayesha@example.com', password: 'demo-password-1' });

    const { episodes } = await getReadSeries(SECOND_SERIES);
    expect(episodes.map((episode) => episode.id)).toEqual([PILOT]);
  });

  it('shows another logged-in user the same public list', async () => {
    await login({ email: 'admin@example.com', password: 'demo-password-2' });

    const { episodes } = await getReadSeries(SECOND_SERIES);
    expect(episodes.map((episode) => episode.id)).toEqual([PILOT]);
  });
});

describe('Series reader mock: not found and bad ids', () => {
  it('gives 404 for a series with no published episode, as if it did not exist', async () => {
    await expect(getReadSeries(MOONLIT)).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });
  });

  it('gives 404 for a series that does not exist', async () => {
    await expect(getReadSeries('ffffffffffffffffffffffff')).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });
  });

  it('gives 400 for a badly formatted id', async () => {
    await expect(getReadSeries('not-an-id')).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  });
});

describe('Series reader mock: every Discover card can be opened', () => {
  it('serves each of the 12 Discover-only demo series with its published episodes', async () => {
    const demoItems = [...(await getDiscoverSeries({ page: 1, limit: 24 })).items].filter((item) =>
      item.series.id.startsWith('d180'),
    );
    expect(demoItems).toHaveLength(12);

    for (const item of demoItems) {
      const { series, episodes } = await getReadSeries(item.series.id);
      expect(series).toEqual({ ...item.series, creator: item.creator });
      expect(episodes).toHaveLength(item.publishedCount);
      expect(episodes).toContainEqual(item.latestEpisode);
    }
  });

  // Demo Webcomic 1 has episodes 1, 3 and 4 published and episode 2 unpublished (Task 182 E2).
  it('lists several published episodes in number order and skips an unpublished one', async () => {
    const { episodes } = await getReadSeries('d18000000000000000000001');

    expect(episodes.map((episode) => [episode.number, episode.title])).toEqual([
      [1, 'Episode 1'],
      [3, 'Episode 3'],
      [4, 'Episode 4'],
    ]);
  });

  it('opens every series that Discover lists, with its latest episode included', async () => {
    const { items } = await getDiscoverSeries({ page: 1, limit: 24 });

    for (const item of items) {
      const { series, episodes } = await getReadSeries(item.series.id);
      expect(series.title).toBe(item.series.title);
      expect(series.creator).toEqual(item.creator);
      expect(episodes).toHaveLength(item.publishedCount);
      expect(episodes.map((episode) => episode.id)).toContain(item.latestEpisode.id);
    }
  });
});
