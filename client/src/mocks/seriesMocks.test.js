import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { login, logout } from './authMocks.js';
import {
  createEpisode,
  createSeries,
  deleteEpisode,
  deleteSeries,
  getEpisode,
  getReadSeries,
  getSeries,
  listEpisodes,
  listMySeries,
  reorderEpisodes,
  resetSeriesMocks,
  updateEpisode,
  updateSeries,
} from './seriesMocks.js';

// Demo ids from seriesMocks.js.
const MOONLIT = '6730f2c4d5e6f7a8b9c0d1e2';
const SECOND = '6730f2c4d5e6f7a8b9c0d1e3';
const EPISODE_1 = '6730f3e6f7a8b9c0d1e2f3a4';
const EPISODE_2 = '6730f4a8b9c0d1e2f3a4b5c6';
const SECOND_EPISODE_3 = '6730f7d1e2f3a4b5c6d7e8f9';
const MISSING = 'aaaaaaaaaaaaaaaaaaaaaaaa';

function loginAsAyesha() {
  return login({ email: 'ayesha@example.com', password: 'demo-password-1' });
}

function loginAsOtherUser() {
  return login({ email: 'admin@example.com', password: 'demo-password-2' });
}

// Runs a call that should fail and returns the error, so its fields can be checked.
async function errorFrom(promise) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Expected the call to fail.');
}

beforeEach(async () => {
  localStorage.clear();
  resetSeriesMocks();
  await loginAsAyesha();
});

afterEach(() => {
  localStorage.clear();
});

describe('seriesMocks: login and ownership', () => {
  it('needs a logged-in user', async () => {
    await logout();
    const error = await errorFrom(listMySeries());
    expect(error.status).toBe(401);
    expect(error.code).toBe('UNAUTHENTICATED');
  });

  it("does not show Ayesha's series to another user", async () => {
    await loginAsOtherUser();
    expect(await listMySeries()).toEqual([]);

    for (const call of [
      getSeries(MOONLIT),
      updateSeries(MOONLIT, { title: 'Taken' }),
      deleteSeries(MOONLIT),
      listEpisodes(MOONLIT),
      createEpisode(MOONLIT, {}),
      reorderEpisodes(MOONLIT, [EPISODE_1, EPISODE_2]),
      getEpisode(EPISODE_1),
      updateEpisode(EPISODE_1, { title: 'Taken' }),
      deleteEpisode(EPISODE_1),
    ]) {
      const error = await errorFrom(call);
      expect(error.status).toBe(404);
      expect(error.code).toBe('NOT_FOUND');
      expect(error.details).toBeNull();
    }

    // Nothing changed for Ayesha.
    await loginAsAyesha();
    expect((await getSeries(MOONLIT)).title).toBe('Moonlit Bakery');
    expect(await listEpisodes(MOONLIT)).toHaveLength(2);
  });

  it('keeps a new series private to the user who made it', async () => {
    await loginAsOtherUser();
    const series = await createSeries({ title: 'Admin comic' });
    expect((await listMySeries()).map((item) => item.id)).toEqual([series.id]);

    await loginAsAyesha();
    expect((await errorFrom(getSeries(series.id))).code).toBe('NOT_FOUND');
  });
});

describe('seriesMocks: ids', () => {
  it('rejects an id that is not a valid id with the path parameter in details', async () => {
    const error = await errorFrom(getSeries('not-an-id'));
    expect(error.status).toBe(400);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toBe('Some fields are not valid.');
    expect(error.details).toEqual([{ field: 'seriesId', message: 'Not a valid id.' }]);
    expect(error.data).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Some fields are not valid.',
      details: error.details,
    });

    expect((await errorFrom(getEpisode('123'))).details[0].field).toBe('episodeId');
    expect((await errorFrom(deleteEpisode(undefined))).details[0].field).toBe('episodeId');
  });

  it('gives NOT_FOUND for a valid id that does not exist', async () => {
    expect((await errorFrom(getSeries(MISSING))).message).toBe('Series not found.');
    expect((await errorFrom(getEpisode(MISSING))).message).toBe('Episode not found.');
  });

  it('checks the body before looking the series up', async () => {
    const error = await errorFrom(updateSeries(MISSING, { title: '   ' }));
    expect(error.status).toBe(400);
    expect(error.details).toEqual([
      { field: 'title', message: 'Title must be 1 to 100 characters.' },
    ]);
  });
});

describe('seriesMocks: series', () => {
  it('lists the two demo series, most recently updated first, with the dashboard fields', async () => {
    const list = await listMySeries();
    expect(list.map((item) => item.id)).toEqual([MOONLIT, SECOND]);

    expect(list[0]).toMatchObject({
      title: 'Moonlit Bakery',
      description: 'A baker who can only open her shop at night.',
      creator: '6730f1a2b3c4d5e6f7a8b9c0',
      episodeCount: 2,
      lastEditedEpisode: {
        id: EPISODE_1,
        number: 1,
        title: '',
        lastSavedAt: '2026-11-10T09:30:00.000Z',
      },
    });
    expect(list[1].title).toMatch(/^\[Mock\]/);
    expect(list[1].episodeCount).toBe(3);
    // In the second series, episode 3 is the most recently saved.
    expect(list[1].lastEditedEpisode).toMatchObject({ id: SECOND_EPISODE_3, number: 3 });
  });

  it('gives lastEditedEpisode null when no episode has been saved', async () => {
    const series = await createSeries({ title: 'Empty' });
    await createEpisode(series.id, {});
    const entry = (await listMySeries()).find((item) => item.id === series.id);
    expect(entry.episodeCount).toBe(1);
    expect(entry.lastEditedEpisode).toBeNull();
  });

  it('creates a series with trimmed text and an empty description by default', async () => {
    const series = await createSeries({ title: '  Night Shift  ' });
    expect(series).toMatchObject({
      title: 'Night Shift',
      description: '',
      creator: '6730f1a2b3c4d5e6f7a8b9c0',
    });
    expect(series.id).toMatch(/^[0-9a-f]{24}$/);
    expect(series.createdAt).toBe(series.updatedAt);
    expect(await getSeries(series.id)).toEqual(series);

    const described = await createSeries({ title: 'Two', description: '  About it.  ' });
    expect(described.description).toBe('About it.');
  });

  it('puts a newly created series first, using createdAt when updatedAt is equal', async () => {
    const first = await createSeries({ title: 'First' });
    const second = await createSeries({ title: 'Second' });
    const ids = (await listMySeries()).map((item) => item.id);
    expect(ids.slice(0, 2).sort()).toEqual([first.id, second.id].sort());
    expect(ids.slice(2)).toEqual([MOONLIT, SECOND]);
  });

  it('validates series text after trimming', async () => {
    const missing = await errorFrom(createSeries({}));
    expect(missing.details).toEqual([
      { field: 'title', message: 'Title must be 1 to 100 characters.' },
    ]);

    const both = await errorFrom(
      createSeries({ title: 'x'.repeat(101), description: 'y'.repeat(1001) }),
    );
    expect(both.details.map((problem) => problem.field)).toEqual(['title', 'description']);

    // 100 characters plus spaces is fine once trimmed.
    const series = await createSeries({ title: ` ${'x'.repeat(100)} ` });
    expect(series.title).toHaveLength(100);
  });

  it('updates the title or description and only then changes updatedAt', async () => {
    const before = await getSeries(MOONLIT);
    const updated = await updateSeries(MOONLIT, { description: '  New blurb. ' });
    expect(updated.title).toBe('Moonlit Bakery');
    expect(updated.description).toBe('New blurb.');
    expect(updated.updatedAt > before.updatedAt).toBe(true);
    expect(updated.createdAt).toBe(before.createdAt);

    const renamed = await updateSeries(MOONLIT, { title: 'Moonlit Bakery 2', description: '' });
    expect(renamed).toMatchObject({ title: 'Moonlit Bakery 2', description: '' });
  });

  it('moves a patched series to the top of the list', async () => {
    await updateSeries(SECOND, { title: '[Mock] Renamed' });
    expect((await listMySeries()).map((item) => item.id)).toEqual([SECOND, MOONLIT]);
  });

  it('rejects an empty series update', async () => {
    const error = await errorFrom(updateSeries(MOONLIT, {}));
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details).toEqual([
      { field: 'body', message: 'Send a title, a description, or both.' },
    ]);
  });

  it('does not change the series updatedAt when its episodes change', async () => {
    const before = (await getSeries(MOONLIT)).updatedAt;
    const episode = await createEpisode(MOONLIT, { title: 'Four' });
    await updateEpisode(episode.id, { title: 'Four again' });
    await reorderEpisodes(MOONLIT, [episode.id, EPISODE_1, EPISODE_2]);
    await deleteEpisode(episode.id);
    expect((await getSeries(MOONLIT)).updatedAt).toBe(before);
  });

  it('deletes a series together with its episodes', async () => {
    expect(await deleteSeries(MOONLIT)).toBeUndefined();
    expect((await listMySeries()).map((item) => item.id)).toEqual([SECOND]);
    expect((await errorFrom(getSeries(MOONLIT))).code).toBe('NOT_FOUND');
    expect((await errorFrom(getEpisode(EPISODE_1))).code).toBe('NOT_FOUND');
  });

  it('returns copies, so changing a result does not change the stored data', async () => {
    const series = await getSeries(MOONLIT);
    series.title = 'Changed outside';
    const [episode] = await listEpisodes(MOONLIT);
    episode.number = 99;
    expect((await getSeries(MOONLIT)).title).toBe('Moonlit Bakery');
    expect((await listEpisodes(MOONLIT))[0].number).toBe(1);
  });

  it('starts from the demo data again after a reset (like a page reload)', async () => {
    await deleteSeries(MOONLIT);
    resetSeriesMocks();
    expect((await listMySeries()).map((item) => item.id)).toEqual([MOONLIT, SECOND]);
  });
});

describe('seriesMocks: episodes', () => {
  it('lists episodes sorted by number, including the seeded statuses', async () => {
    const episodes = await listEpisodes(MOONLIT);
    expect(
      episodes.map((episode) => [
        episode.id,
        episode.number,
        episode.title,
        episode.status,
        episode.publishedAt,
        episode.lastSavedAt,
      ]),
    ).toEqual([
      [EPISODE_1, 1, '', 'draft', null, '2026-11-10T09:30:00.000Z'],
      [EPISODE_2, 2, '', 'draft', null, null],
    ]);

    const second = await listEpisodes(SECOND);
    expect(second.map((episode) => episode.number)).toEqual([1, 3, 4]);
    expect(second.map((episode) => episode.status)).toEqual(['published', 'unpublished', 'draft']);
  });

  it('creates a draft numbered the highest number plus 1', async () => {
    const episode = await createEpisode(SECOND, { title: '  Five  ' });
    expect(episode).toMatchObject({
      series: SECOND,
      creator: '6730f1a2b3c4d5e6f7a8b9c0',
      number: 5,
      title: 'Five',
      status: 'draft',
      publishedAt: null,
      lastSavedAt: null,
    });
    expect(episode.id).toMatch(/^[0-9a-f]{24}$/);

    const untitled = await createEpisode(SECOND);
    expect(untitled).toMatchObject({ number: 6, title: '' });
  });

  it('numbers the first episode of a new series 1', async () => {
    const series = await createSeries({ title: 'Fresh' });
    expect((await createEpisode(series.id, {})).number).toBe(1);
  });

  it('validates the episode title and checks the series id first', async () => {
    const tooLong = await errorFrom(createEpisode(MOONLIT, { title: 'x'.repeat(101) }));
    expect(tooLong.details).toEqual([
      { field: 'title', message: 'Title must be at most 100 characters.' },
    ]);

    const badId = await errorFrom(createEpisode('nope', { title: 'x'.repeat(101) }));
    expect(badId.details.map((problem) => problem.field)).toEqual(['seriesId', 'title']);
  });

  it('gets and renames an episode, allowing an empty title', async () => {
    const before = await getEpisode(EPISODE_2);
    expect(before.title).toBe('');

    const renamed = await updateEpisode(EPISODE_2, { title: '  Flour at Dawn ' });
    expect(renamed.title).toBe('Flour at Dawn');
    expect(renamed.updatedAt > before.updatedAt).toBe(true);
    expect(renamed.status).toBe('draft');

    expect((await updateEpisode(EPISODE_2, { title: '   ' })).title).toBe('');
  });

  it('requires a title when renaming an episode', async () => {
    const error = await errorFrom(updateEpisode(EPISODE_2, {}));
    expect(error.details).toEqual([{ field: 'title', message: 'Title is required.' }]);
  });

  it('deletes an episode without renumbering the others', async () => {
    expect(await deleteEpisode(EPISODE_1)).toBeUndefined();
    const episodes = await listEpisodes(MOONLIT);
    expect(episodes.map((episode) => episode.number)).toEqual([2]);

    // The next new episode still follows the highest number.
    expect((await createEpisode(MOONLIT, {})).number).toBe(3);
  });
});

describe('seriesMocks: reordering', () => {
  it('renumbers the episodes 1, 2 in the new order', async () => {
    const result = await reorderEpisodes(MOONLIT, [EPISODE_2, EPISODE_1]);
    expect(result.map((episode) => [episode.id, episode.number])).toEqual([
      [EPISODE_2, 1],
      [EPISODE_1, 2],
    ]);
    expect((await listEpisodes(MOONLIT)).map((episode) => episode.id)).toEqual([
      EPISODE_2,
      EPISODE_1,
    ]);
  });

  it('closes the number gaps left by deletes', async () => {
    const ids = (await listEpisodes(SECOND)).map((episode) => episode.id);
    const result = await reorderEpisodes(SECOND, ids);
    expect(result.map((episode) => episode.number)).toEqual([1, 2, 3]);
  });

  it("does not change the episodes' updatedAt", async () => {
    const before = await listEpisodes(MOONLIT);
    const result = await reorderEpisodes(MOONLIT, [EPISODE_2, EPISODE_1]);
    for (const episode of result) {
      const original = before.find((item) => item.id === episode.id);
      expect(episode.updatedAt).toBe(original.updatedAt);
    }
  });

  it.each([
    ['a missing episode', [EPISODE_1]],
    ['a repeated episode', [EPISODE_1, EPISODE_2, EPISODE_2]],
    ['an episode from another series', [EPISODE_1, '6730f6c0d1e2f3a4b5c6d7e8']],
    ['an unknown id', [EPISODE_1, MISSING]],
    ['an id that is not valid', [EPISODE_1, 'bad']],
    ['something that is not a list', 'not-a-list'],
  ])('rejects %s and changes nothing', async (_label, episodeIds) => {
    const error = await errorFrom(reorderEpisodes(MOONLIT, episodeIds));
    expect(error.status).toBe(400);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details).toEqual([
      { field: 'episodeIds', message: 'List every episode of this series exactly once.' },
    ]);
    expect((await listEpisodes(MOONLIT)).map((episode) => episode.id)).toEqual([
      EPISODE_1,
      EPISODE_2,
    ]);
  });

  it('gives NOT_FOUND for a well-formed list on a series that does not exist', async () => {
    const error = await errorFrom(reorderEpisodes(MISSING, [EPISODE_1]));
    expect(error.code).toBe('NOT_FOUND');
  });
});


// Public reader tests: guests can read published content, but never drafts.
describe('seriesMocks: public series reader', () => {
  it('allows a guest to read a series with published episodes', async () => {
    await logout();

    const result = await getReadSeries(SECOND);

    expect(result.series).toMatchObject({
      id: SECOND,
      title: '[Mock] Second demo series',
      creator: {
        id: '6730f1a2b3c4d5e6f7a8b9c0',
        name: 'Ayesha Khan',
      },
    });

    expect(result.episodes).toHaveLength(1);
    expect(result.episodes[0]).toMatchObject({
      id: '6730f6c0d1e2f3a4b5c6d7e8',
      number: 1,
    });
  });

  it('returns only the public fields and excludes unpublished episodes', async () => {
    await logout();

    const result = await getReadSeries(SECOND);

    expect(Object.keys(result)).toEqual(['series', 'episodes']);
    expect(Object.keys(result.series)).toEqual([
      'id',
      'title',
      'description',
      'creator',
    ]);
    expect(Object.keys(result.series.creator)).toEqual(['id', 'name']);
    expect(Object.keys(result.episodes[0])).toEqual([
      'id',
      'number',
      'title',
      'publishedAt',
    ]);

    // Episode 3 is unpublished and Episode 4 is a draft.
    expect(result.episodes.map((episode) => episode.number)).toEqual([1]);
    expect(JSON.stringify(result)).not.toContain('lastSavedAt');
    expect(JSON.stringify(result)).not.toContain('referenceImages');
    expect(JSON.stringify(result)).not.toContain('email');
  });

  it('returns NOT_FOUND when a series has no published episodes', async () => {
    await logout();

    const error = await errorFrom(getReadSeries(MOONLIT));

    expect(error.status).toBe(404);
    expect(error.code).toBe('NOT_FOUND');
    expect(error.message).toBe('Series not found.');
  });

  it('returns NOT_FOUND for a series that does not exist', async () => {
    await logout();

    const error = await errorFrom(getReadSeries(MISSING));

    expect(error.status).toBe(404);
    expect(error.code).toBe('NOT_FOUND');
  });

  it('rejects an invalid series id', async () => {
    await logout();

    const error = await errorFrom(getReadSeries('invalid-id'));

    expect(error.status).toBe(400);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details[0].field).toBe('seriesId');
  });
});

