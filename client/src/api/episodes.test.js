import { beforeEach, describe, expect, it, vi } from 'vitest';

// The mode switch, request() and the mock functions are replaced, so these tests check only
// what episodes.js does: which route it calls, what it sends and how it unwraps the answer.
const mode = vi.hoisted(() => ({ mocks: false }));

vi.mock('../mocks/mockMode.js', () => ({
  get USE_MOCKS() {
    return mode.mocks;
  },
}));
vi.mock('./client.js', () => ({ request: vi.fn() }));
vi.mock('../mocks/seriesMocks.js', () => ({
  createEpisode: vi.fn(),
  listEpisodes: vi.fn(),
  reorderEpisodes: vi.fn(),
  getEpisode: vi.fn(),
  updateEpisode: vi.fn(),
  deleteEpisode: vi.fn(),
}));

const { request } = await import('./client.js');
const mocks = await import('../mocks/seriesMocks.js');
const { createEpisode, deleteEpisode, getEpisode, listEpisodes, reorderEpisodes, updateEpisode } =
  await import('./episodes.js');

const SERIES_ID = '6730f2c4d5e6f7a8b9c0d1e2';
const EPISODE_ID = '6730f3e6f7a8b9c0d1e2f3a4';
const OTHER_ID = '6730f4a8b9c0d1e2f3a4b5c6';
const episode = { id: EPISODE_ID, number: 1, title: 'The First Night' };

beforeEach(() => {
  vi.clearAllMocks();
  mode.mocks = false;
});

describe('episodes API with the real server', () => {
  it('createEpisode posts to the series and returns data.episode', async () => {
    request.mockResolvedValue({ episode });
    await expect(createEpisode(SERIES_ID, { title: 'Four' })).resolves.toBe(episode);
    expect(request).toHaveBeenCalledWith('POST', `/api/series/${SERIES_ID}/episodes`, {
      title: 'Four',
    });
  });

  it('createEpisode works without a title', async () => {
    request.mockResolvedValue({ episode });
    await createEpisode(SERIES_ID);
    expect(request).toHaveBeenCalledWith('POST', `/api/series/${SERIES_ID}/episodes`, {
      title: undefined,
    });
  });

  it('listEpisodes gets the series episodes and returns data.episodes', async () => {
    const episodes = [episode];
    request.mockResolvedValue({ episodes });
    await expect(listEpisodes(SERIES_ID)).resolves.toBe(episodes);
    expect(request).toHaveBeenCalledWith('GET', `/api/series/${SERIES_ID}/episodes`);
  });

  it('reorderEpisodes puts the new order and returns data.episodes', async () => {
    const episodes = [episode];
    request.mockResolvedValue({ episodes });
    await expect(reorderEpisodes(SERIES_ID, [OTHER_ID, EPISODE_ID])).resolves.toBe(episodes);
    expect(request).toHaveBeenCalledWith('PUT', `/api/series/${SERIES_ID}/episodes/order`, {
      episodeIds: [OTHER_ID, EPISODE_ID],
    });
  });

  it('getEpisode gets one episode and returns data.episode', async () => {
    request.mockResolvedValue({ episode });
    await expect(getEpisode(EPISODE_ID)).resolves.toBe(episode);
    expect(request).toHaveBeenCalledWith('GET', `/api/episodes/${EPISODE_ID}`);
  });

  it('updateEpisode patches the title and returns data.episode', async () => {
    request.mockResolvedValue({ episode });
    await expect(updateEpisode(EPISODE_ID, { title: '' })).resolves.toBe(episode);
    expect(request).toHaveBeenCalledWith('PATCH', `/api/episodes/${EPISODE_ID}`, { title: '' });
  });

  it('deleteEpisode sends DELETE and returns nothing', async () => {
    request.mockResolvedValue(null);
    await expect(deleteEpisode(EPISODE_ID)).resolves.toBeUndefined();
    expect(request).toHaveBeenCalledWith('DELETE', `/api/episodes/${EPISODE_ID}`);
  });

  it('encodes ids in the path', async () => {
    request.mockResolvedValue({ episodes: [] });
    await listEpisodes('a/b');
    expect(request).toHaveBeenCalledWith('GET', '/api/series/a%2Fb/episodes');
  });

  it('passes errors from request() through unchanged', async () => {
    const error = new Error('Some fields are not valid.');
    request.mockRejectedValue(error);
    await expect(reorderEpisodes(SERIES_ID, [])).rejects.toBe(error);
  });
});

describe('episodes API in mock mode', () => {
  beforeEach(() => {
    mode.mocks = true;
  });

  it('uses the mock functions and never calls the server', async () => {
    mocks.createEpisode.mockResolvedValue(episode);
    mocks.listEpisodes.mockResolvedValue([episode]);
    mocks.reorderEpisodes.mockResolvedValue([episode]);
    mocks.getEpisode.mockResolvedValue(episode);
    mocks.updateEpisode.mockResolvedValue(episode);
    mocks.deleteEpisode.mockResolvedValue(undefined);

    await expect(createEpisode(SERIES_ID, { title: 'T' })).resolves.toBe(episode);
    expect(mocks.createEpisode).toHaveBeenCalledWith(SERIES_ID, { title: 'T' });

    await expect(listEpisodes(SERIES_ID)).resolves.toEqual([episode]);
    expect(mocks.listEpisodes).toHaveBeenCalledWith(SERIES_ID);

    await expect(reorderEpisodes(SERIES_ID, [EPISODE_ID])).resolves.toEqual([episode]);
    expect(mocks.reorderEpisodes).toHaveBeenCalledWith(SERIES_ID, [EPISODE_ID]);

    await expect(getEpisode(EPISODE_ID)).resolves.toBe(episode);
    expect(mocks.getEpisode).toHaveBeenCalledWith(EPISODE_ID);

    await expect(updateEpisode(EPISODE_ID, { title: 'New' })).resolves.toBe(episode);
    expect(mocks.updateEpisode).toHaveBeenCalledWith(EPISODE_ID, { title: 'New' });

    await expect(deleteEpisode(EPISODE_ID)).resolves.toBeUndefined();
    expect(mocks.deleteEpisode).toHaveBeenCalledWith(EPISODE_ID);

    expect(request).not.toHaveBeenCalled();
  });
});
