import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { login, logout } from './authMocks.js';
import { deleteEpisode, getEpisode, resetSeriesMocks } from './seriesMocks.js';
import { getNote, resetNotesMocks, saveNote } from './notesMocks.js';

// Demo ids from seriesMocks.js and notesMocks.js.
const AYESHA_ID = '6730f1a2b3c4d5e6f7a8b9c0';
const EPISODE_1 = '6730f3e6f7a8b9c0d1e2f3a4'; // has the saved demo note
const EPISODE_2 = '6730f4a8b9c0d1e2f3a4b5c6'; // has no note yet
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
  resetNotesMocks();
  await loginAsAyesha();
});

afterEach(() => {
  localStorage.clear();
});

describe('notesMocks: getNote', () => {
  it('returns the saved demo note of episode 1', async () => {
    expect(await getNote(EPISODE_1)).toEqual({
      id: '6730f5a8b9c0d1e2f3a4b5c6',
      episode: EPISODE_1,
      creator: AYESHA_ID,
      content: 'Mina finds a key in the flour sack.',
      createdAt: '2026-11-10T09:20:00.000Z',
      updatedAt: '2026-11-10T09:25:00.000Z',
    });
  });

  it('returns an unsaved note (I8) for an episode whose note was never saved', async () => {
    expect(await getNote(EPISODE_2)).toEqual({
      id: null,
      episode: EPISODE_2,
      creator: AYESHA_ID,
      content: '',
      createdAt: null,
      updatedAt: null,
    });
  });

  it('returns a copy, so changing it does not change the stored note', async () => {
    const note = await getNote(EPISODE_1);
    note.content = 'Changed outside';
    expect((await getNote(EPISODE_1)).content).toBe('Mina finds a key in the flour sack.');
  });
});

describe('notesMocks: saveNote', () => {
  it('the first save creates the note', async () => {
    const saved = await saveNote(EPISODE_2, 'Premise: a midnight delivery.');
    expect(saved.id).toMatch(/^[0-9a-f]{24}$/);
    expect(saved.episode).toBe(EPISODE_2);
    expect(saved.creator).toBe(AYESHA_ID);
    expect(saved.content).toBe('Premise: a midnight delivery.');
    expect(saved.createdAt).toBe(saved.updatedAt);
    expect(await getNote(EPISODE_2)).toEqual(saved);
  });

  it('a second save updates the same note instead of creating another', async () => {
    const first = await saveNote(EPISODE_2, 'First');
    const second = await saveNote(EPISODE_2, 'Second');
    expect(second.id).toBe(first.id);
    expect(second.createdAt).toBe(first.createdAt);
    expect(second.content).toBe('Second');
    expect((await getNote(EPISODE_2)).content).toBe('Second');
  });

  it('updates the saved demo note, keeping its id and createdAt', async () => {
    const saved = await saveNote(EPISODE_1, 'Rewritten');
    expect(saved.id).toBe('6730f5a8b9c0d1e2f3a4b5c6');
    expect(saved.createdAt).toBe('2026-11-10T09:20:00.000Z');
    expect(saved.updatedAt).not.toBe('2026-11-10T09:25:00.000Z');
  });

  it('keeps the content exactly as typed (no trimming) and accepts empty content', async () => {
    expect((await saveNote(EPISODE_2, '  Scene list:\n1. Bakery  \n')).content).toBe(
      '  Scene list:\n1. Bakery  \n',
    );
    expect((await saveNote(EPISODE_2, '')).content).toBe('');
  });

  it('accepts exactly 20,000 characters and refuses 20,001 with VALIDATION_ERROR', async () => {
    expect((await saveNote(EPISODE_2, 'a'.repeat(20000))).content).toHaveLength(20000);

    const error = await errorFrom(saveNote(EPISODE_2, 'a'.repeat(20001)));
    expect(error.status).toBe(400);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details).toEqual([
      { field: 'content', message: 'Content must be at most 20000 characters.' },
    ]);
    // Nothing was changed by the refused save.
    expect((await getNote(EPISODE_2)).content).toHaveLength(20000);
  });

  it('refuses missing or non-text content', async () => {
    for (const content of [undefined, null, 42]) {
      const error = await errorFrom(saveNote(EPISODE_2, content));
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.details[0].field).toBe('content');
    }
  });

  it('does not change the episode (lastSavedAt is only for panel saves)', async () => {
    const before = await getEpisode(EPISODE_2);
    await saveNote(EPISODE_2, 'Notes');
    expect(await getEpisode(EPISODE_2)).toEqual(before);
  });
});

describe('notesMocks: login, ids and ownership', () => {
  it('needs a logged-in user', async () => {
    await logout();
    for (const call of [getNote(EPISODE_1), saveNote(EPISODE_1, 'x')]) {
      const error = await errorFrom(call);
      expect(error.status).toBe(401);
      expect(error.code).toBe('UNAUTHENTICATED');
    }
  });

  it("answers someone else's episode with 404 NOT_FOUND and leaves Ayesha's note alone", async () => {
    await loginAsOtherUser();
    for (const call of [getNote(EPISODE_1), saveNote(EPISODE_1, 'Taken')]) {
      const error = await errorFrom(call);
      expect(error.status).toBe(404);
      expect(error.code).toBe('NOT_FOUND');
    }

    await loginAsAyesha();
    expect((await getNote(EPISODE_1)).content).toBe('Mina finds a key in the flour sack.');
  });

  it('answers a missing episode with 404 and a badly formatted id with 400', async () => {
    expect((await errorFrom(getNote(MISSING))).code).toBe('NOT_FOUND');
    expect((await errorFrom(saveNote(MISSING, 'x'))).code).toBe('NOT_FOUND');

    const badGet = await errorFrom(getNote('not-an-id'));
    expect(badGet.code).toBe('VALIDATION_ERROR');
    const badSave = await errorFrom(saveNote('not-an-id', 'a'.repeat(20001)));
    expect(badSave.code).toBe('VALIDATION_ERROR');
    // Every problem with the request is listed at once.
    expect(badSave.details.map((detail) => detail.field)).toEqual(['episodeId', 'content']);
  });

  it('a deleted episode can no longer be read or saved', async () => {
    await deleteEpisode(EPISODE_1);
    expect((await errorFrom(getNote(EPISODE_1))).code).toBe('NOT_FOUND');
    expect((await errorFrom(saveNote(EPISODE_1, 'x'))).code).toBe('NOT_FOUND');
  });

  it('resetNotesMocks puts the demo data back', async () => {
    await saveNote(EPISODE_1, 'Changed');
    await saveNote(EPISODE_2, 'New');
    resetNotesMocks();
    expect((await getNote(EPISODE_1)).content).toBe('Mina finds a key in the flour sack.');
    expect((await getNote(EPISODE_2)).id).toBeNull();
  });
});
