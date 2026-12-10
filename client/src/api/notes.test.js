import { beforeEach, describe, expect, it, vi } from 'vitest';

// The mode switch, request() and the mock functions are replaced, so these tests check only
// what notes.js does: which route it calls, what it sends and how it unwraps the answer.
const mode = vi.hoisted(() => ({ mocks: false }));

vi.mock('../mocks/mockMode.js', () => ({
  get USE_MOCKS() {
    return mode.mocks;
  },
}));
vi.mock('./client.js', () => ({ request: vi.fn() }));
vi.mock('../mocks/notesMocks.js', () => ({
  getNote: vi.fn(),
  saveNote: vi.fn(),
}));

const { request } = await import('./client.js');
const mocks = await import('../mocks/notesMocks.js');
const { getNote, saveNote } = await import('./notes.js');

const EPISODE_ID = '6730f3e6f7a8b9c0d1e2f3a4';
const note = {
  id: '6730f5a8b9c0d1e2f3a4b5c6',
  episode: EPISODE_ID,
  creator: '6730f1a2b3c4d5e6f7a8b9c0',
  content: 'Mina finds a key in the flour sack.',
  createdAt: '2026-11-10T09:20:00.000Z',
  updatedAt: '2026-11-10T09:25:00.000Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  mode.mocks = false;
});

describe('notes API with the real server', () => {
  it('getNote gets the episode note and returns data.note', async () => {
    request.mockResolvedValue({ note });
    await expect(getNote(EPISODE_ID)).resolves.toBe(note);
    expect(request).toHaveBeenCalledWith('GET', `/api/episodes/${EPISODE_ID}/notes`);
  });

  it('saveNote puts the content and returns data.note', async () => {
    request.mockResolvedValue({ note });
    await expect(saveNote(EPISODE_ID, 'Scene list:\n1. The bakery')).resolves.toBe(note);
    expect(request).toHaveBeenCalledWith('PUT', `/api/episodes/${EPISODE_ID}/notes`, {
      content: 'Scene list:\n1. The bakery',
    });
  });

  it('saveNote sends empty content as it is', async () => {
    request.mockResolvedValue({ note: { ...note, content: '' } });
    await saveNote(EPISODE_ID, '');
    expect(request).toHaveBeenCalledWith('PUT', `/api/episodes/${EPISODE_ID}/notes`, {
      content: '',
    });
  });

  it('encodes the episode id in the path', async () => {
    request.mockResolvedValue({ note });
    await getNote('a/b');
    expect(request).toHaveBeenCalledWith('GET', '/api/episodes/a%2Fb/notes');
  });

  it('passes errors from request() through unchanged', async () => {
    const error = new Error('Some fields are not valid.');
    request.mockRejectedValue(error);
    await expect(saveNote(EPISODE_ID, 'x')).rejects.toBe(error);
  });
});

describe('notes API in mock mode', () => {
  beforeEach(() => {
    mode.mocks = true;
  });

  it('uses the mock functions and never calls the server', async () => {
    mocks.getNote.mockResolvedValue(note);
    mocks.saveNote.mockResolvedValue(note);

    await expect(getNote(EPISODE_ID)).resolves.toBe(note);
    expect(mocks.getNote).toHaveBeenCalledWith(EPISODE_ID);

    await expect(saveNote(EPISODE_ID, 'New notes')).resolves.toBe(note);
    expect(mocks.saveNote).toHaveBeenCalledWith(EPISODE_ID, 'New notes');

    expect(request).not.toHaveBeenCalled();
  });
});
