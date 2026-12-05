import { beforeEach, describe, expect, it, vi } from 'vitest';

// The mode switch, request() and the mock functions are replaced, so these tests check only
// what series.js does: which route it calls, what it sends and how it unwraps the answer.
const mode = vi.hoisted(() => ({ mocks: false }));

vi.mock('../mocks/mockMode.js', () => ({
  get USE_MOCKS() {
    return mode.mocks;
  },
}));
vi.mock('./client.js', () => ({ request: vi.fn() }));
vi.mock('../mocks/seriesMocks.js', () => ({
  createSeries: vi.fn(),
  listMySeries: vi.fn(),
  getSeries: vi.fn(),
  updateSeries: vi.fn(),
  deleteSeries: vi.fn(),
}));

const { request } = await import('./client.js');
const mocks = await import('../mocks/seriesMocks.js');
const { createSeries, deleteSeries, getSeries, listMySeries, updateSeries } =
  await import('./series.js');

const SERIES_ID = '6730f2c4d5e6f7a8b9c0d1e2';
const series = { id: SERIES_ID, title: 'Moonlit Bakery' };

beforeEach(() => {
  vi.clearAllMocks();
  mode.mocks = false;
});

describe('series API with the real server', () => {
  it('createSeries posts the fields and returns data.series', async () => {
    request.mockResolvedValue({ series });
    await expect(createSeries({ title: 'Moonlit Bakery', description: 'Night' })).resolves.toBe(
      series,
    );
    expect(request).toHaveBeenCalledWith('POST', '/api/series', {
      title: 'Moonlit Bakery',
      description: 'Night',
    });
  });

  it('listMySeries gets /api/series/mine and returns the list unchanged', async () => {
    const list = [{ ...series, episodeCount: 3, lastEditedEpisode: null }];
    request.mockResolvedValue({ series: list });
    await expect(listMySeries()).resolves.toBe(list);
    expect(request).toHaveBeenCalledWith('GET', '/api/series/mine');
  });

  it('getSeries gets one series and returns data.series', async () => {
    request.mockResolvedValue({ series });
    await expect(getSeries(SERIES_ID)).resolves.toBe(series);
    expect(request).toHaveBeenCalledWith('GET', `/api/series/${SERIES_ID}`);
  });

  it('updateSeries patches the fields and returns data.series', async () => {
    request.mockResolvedValue({ series });
    await expect(updateSeries(SERIES_ID, { title: 'New' })).resolves.toBe(series);
    expect(request).toHaveBeenCalledWith('PATCH', `/api/series/${SERIES_ID}`, {
      title: 'New',
      description: undefined,
    });
  });

  it('deleteSeries sends DELETE and returns nothing', async () => {
    request.mockResolvedValue(null);
    await expect(deleteSeries(SERIES_ID)).resolves.toBeUndefined();
    expect(request).toHaveBeenCalledWith('DELETE', `/api/series/${SERIES_ID}`);
  });

  it('encodes the id in the path', async () => {
    request.mockResolvedValue({ series });
    await getSeries('a/b?c');
    expect(request).toHaveBeenCalledWith('GET', '/api/series/a%2Fb%3Fc');
  });

  it('passes errors from request() through unchanged', async () => {
    const error = new Error('Series not found.');
    request.mockRejectedValue(error);
    await expect(getSeries(SERIES_ID)).rejects.toBe(error);
  });
});

describe('series API in mock mode', () => {
  beforeEach(() => {
    mode.mocks = true;
  });

  it('uses the mock functions and never calls the server', async () => {
    mocks.createSeries.mockResolvedValue(series);
    mocks.listMySeries.mockResolvedValue([series]);
    mocks.getSeries.mockResolvedValue(series);
    mocks.updateSeries.mockResolvedValue(series);
    mocks.deleteSeries.mockResolvedValue(undefined);

    await expect(createSeries({ title: 'T', description: 'D' })).resolves.toBe(series);
    expect(mocks.createSeries).toHaveBeenCalledWith({ title: 'T', description: 'D' });

    await expect(listMySeries()).resolves.toEqual([series]);

    await expect(getSeries(SERIES_ID)).resolves.toBe(series);
    expect(mocks.getSeries).toHaveBeenCalledWith(SERIES_ID);

    await expect(updateSeries(SERIES_ID, { description: 'D' })).resolves.toBe(series);
    expect(mocks.updateSeries).toHaveBeenCalledWith(SERIES_ID, {
      title: undefined,
      description: 'D',
    });

    await expect(deleteSeries(SERIES_ID)).resolves.toBeUndefined();
    expect(mocks.deleteSeries).toHaveBeenCalledWith(SERIES_ID);

    expect(request).not.toHaveBeenCalled();
  });
});
