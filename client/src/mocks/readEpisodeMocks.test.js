import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { login, logout } from './authMocks.js';
import { getDiscoverSeries, getReadEpisode, resetSeriesMocks } from './seriesMocks.js';

// The mock of GET /api/read/episodes/:episodeId (Task 10.11, docs/api.md "Public reading").
// Demo Webcomic 1 (Discover-only) has episodes 1, 3 and 4 published, episode 3 with 20 panels,
// and episode 2 unpublished (Task 182 decisions E2 and E3). The seed series from Ayesha has
// episode 1 published, episode 3 unpublished and episode 4 a draft.

const DEMO_SERIES = 'd18000000000000000000001';
const DEMO_EP1 = 'e18000000000000000000001';
const DEMO_EP2_UNPUBLISHED = 'e18000000000000000000102';
const DEMO_EP3 = 'e18000000000000000000103';
const DEMO_EP4 = 'e18000000000000000000104';
const SECOND_SERIES = '6730f2c4d5e6f7a8b9c0d1e3';
const PILOT = '6730f6c0d1e2f3a4b5c6d7e8';
const SEED_UNPUBLISHED = '6730f7d1e2f3a4b5c6d7e8f9';
const SEED_DRAFT = '6730f8e2f3a4b5c6d7e8f9a0';

// The text inside a mock panel image (an SVG data: URL).
function panelText(url) {
  return decodeURIComponent(url.split(',')[1]).match(/<text[^>]*>([^<]*)<\/text>/)[1];
}

beforeEach(() => {
  resetSeriesMocks();
});

afterEach(async () => {
  await logout();
});

describe('Reader view mock: the episode', () => {
  it('returns the public episode fields with its series id', async () => {
    const { episode } = await getReadEpisode(DEMO_EP3);

    expect(episode).toEqual({
      id: DEMO_EP3,
      series: DEMO_SERIES,
      number: 3,
      title: 'Episode 3',
      publishedAt: '2026-12-10T12:00:00.000Z',
    });
  });

  it('gives exactly 20 panel images for the 20-panel episode, in panel order', async () => {
    const { images } = await getReadEpisode(DEMO_EP3);

    expect(images).toHaveLength(20);
    expect(images.every((url) => url.startsWith('data:image/svg+xml'))).toBe(true);
    expect(images.map(panelText)).toEqual(
      Array.from({ length: 20 }, (_, index) => `Episode 3 · Panel ${index + 1} of 20`),
    );
  });

  it('gives every other published episode a few panels', async () => {
    expect((await getReadEpisode(DEMO_EP1)).images).toHaveLength(4);
    expect((await getReadEpisode(DEMO_EP4)).images).toHaveLength(3);
    expect((await getReadEpisode(PILOT)).images).toHaveLength(3);
  });

  it('can open the latest episode of every series on Discover', async () => {
    const { items } = await getDiscoverSeries({ page: 1, limit: 24 });

    for (const item of items) {
      const { episode, images } = await getReadEpisode(item.latestEpisode.id);
      expect(episode.series).toBe(item.series.id);
      expect(images.length).toBeGreaterThan(0);
    }
  });

  it('has exactly one 20-panel episode, which is not a latest episode on Discover', async () => {
    const { items } = await getDiscoverSeries({ page: 1, limit: 24 });
    const counts = await Promise.all(
      items.map(async (item) => (await getReadEpisode(item.latestEpisode.id)).images.length),
    );

    expect(counts).not.toContain(20);
    expect((await getReadEpisode(DEMO_EP3)).images).toHaveLength(20);
  });
});

describe('Reader view mock: Previous and Next', () => {
  it('skips the unpublished episode 2 in both directions', async () => {
    const first = await getReadEpisode(DEMO_EP1);
    expect(first.previousEpisodeId).toBeNull();
    expect(first.nextEpisodeId).toBe(DEMO_EP3);

    const middle = await getReadEpisode(DEMO_EP3);
    expect(middle.previousEpisodeId).toBe(DEMO_EP1);
    expect(middle.nextEpisodeId).toBe(DEMO_EP4);

    const last = await getReadEpisode(DEMO_EP4);
    expect(last.previousEpisodeId).toBe(DEMO_EP3);
    expect(last.nextEpisodeId).toBeNull();
  });

  it('has neither for a series with one published episode, skipping its draft', async () => {
    const pilot = await getReadEpisode(PILOT);

    expect(pilot.episode.series).toBe(SECOND_SERIES);
    expect(pilot.previousEpisodeId).toBeNull();
    expect(pilot.nextEpisodeId).toBeNull();
  });
});

describe('Reader view mock: who can read', () => {
  it('works for a guest (nobody logged in)', async () => {
    await logout();
    await expect(getReadEpisode(PILOT)).resolves.toMatchObject({ episode: { id: PILOT } });
  });

  it('works the same for the owner and for another user', async () => {
    await login({ email: 'ayesha@example.com', password: 'demo-password-1' });
    await expect(getReadEpisode(PILOT)).resolves.toMatchObject({ episode: { id: PILOT } });
    await logout();

    await login({ email: 'admin@example.com', password: 'demo-password-2' });
    await expect(getReadEpisode(PILOT)).resolves.toMatchObject({ episode: { id: PILOT } });
  });

  it('never gives the owner a draft or an unpublished episode', async () => {
    await login({ email: 'ayesha@example.com', password: 'demo-password-1' });

    await expect(getReadEpisode(SEED_DRAFT)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(getReadEpisode(SEED_UNPUBLISHED)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('Reader view mock: not available and bad ids', () => {
  it.each([
    ['an unpublished demo episode (with a publishedAt date)', DEMO_EP2_UNPUBLISHED],
    ['an unpublished seed episode (with a publishedAt date)', SEED_UNPUBLISHED],
    ['a draft', SEED_DRAFT],
    ['an episode that does not exist', 'ffffffffffffffffffffffff'],
  ])('gives 404 for %s', async (_case, id) => {
    await expect(getReadEpisode(id)).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });
  });

  it('gives 400 for a badly formatted id', async () => {
    await expect(getReadEpisode('not-an-id')).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  });

  it('returns only the public fields', async () => {
    const answer = await getReadEpisode(DEMO_EP1);

    expect(Object.keys(answer).sort()).toEqual([
      'episode',
      'images',
      'nextEpisodeId',
      'previousEpisodeId',
    ]);
    expect(Object.keys(answer.episode).sort()).toEqual([
      'id',
      'number',
      'publishedAt',
      'series',
      'title',
    ]);
  });
});
