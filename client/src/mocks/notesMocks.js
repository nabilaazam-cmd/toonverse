import { ApiRequestError } from '../api/client.js';
import { me } from './authMocks.js';
import { getEpisode } from './seriesMocks.js';

// Fake versions of the episode notes routes in docs/api.md ("Episode notes"), used only in
// mock mode (see mockMode.js) while the FYP 1 backend does not exist (Issue #21 D8). They
// return the same Note shape and throw the same ApiRequestError codes as the real API.
//
// Everything lives in memory: saved notes are lost when the page reloads (FYP 1 decision;
// keeping them after a refresh is FYP 2 work). Nothing is written to localStorage.
//
// The episode is looked up through the series mock's getEpisode(), so a missing episode,
// someone else's episode and a badly formatted id are answered exactly as there.
// Temporary mock assumptions (not part of the API contract):
//   - A note is not removed when its episode or series is deleted. Ids are never reused, and
//     the deleted episode can no longer be found, so such a note can never be reached again.
//   - Saving a note does not change the episode's lastSavedAt (only panel saves do,
//     docs/api.md), nor anything else on the episode or the series.
//   - INVALID_INPUT and 413 PAYLOAD_TOO_LARGE are server protections and are not imitated here.

// docs/api.md: content is 0–20,000 characters.
const MAX_CONTENT_LENGTH = 20000;

// Demo data: the saved note of the docs/api.md example, on episode 1 of Moonlit Bakery
// (owned by the demo user Ayesha). Every other episode starts with no saved note.
const SEED_NOTES = [
  {
    id: '6730f5a8b9c0d1e2f3a4b5c6',
    episode: '6730f3e6f7a8b9c0d1e2f3a4',
    creator: '6730f1a2b3c4d5e6f7a8b9c0',
    content: 'Mina finds a key in the flour sack.',
    createdAt: '2026-11-10T09:20:00.000Z',
    updatedAt: '2026-11-10T09:25:00.000Z',
  },
];

// The current notes. Each record is a copy, so the seeds above never change.
let noteList = [];

// Puts the demo data back. It runs once when the module loads (a page reload therefore starts
// fresh); tests also call it so every test starts from the same data.
export function resetNotesMocks() {
  noteList = SEED_NOTES.map((record) => ({ ...record }));
}
resetNotesMocks();

// ---------- helpers ----------

function validationError(details) {
  return new ApiRequestError({
    status: 400,
    code: 'VALIDATION_ERROR',
    message: 'Some fields are not valid.',
    details,
    data: { code: 'VALIDATION_ERROR', message: 'Some fields are not valid.', details },
  });
}

// A new id in the same form as a MongoDB ObjectId: 24 hexadecimal characters.
function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

const OBJECT_ID = /^[0-9a-f]{24}$/i;

function checkContent(content) {
  if (typeof content !== 'string' || content.length > MAX_CONTENT_LENGTH) {
    return { field: 'content', message: 'Content must be at most 20000 characters.' };
  }
  return null;
}

// ---------- notes ----------

// GET /api/episodes/:episodeId/notes. The order follows the real server: login (401/403),
// the id (400), then the episode lookup (404).
export async function getNote(episodeId) {
  // getEpisode() checks the login, the id and that the episode is the user's own.
  const episode = await getEpisode(episodeId);
  const record = noteList.find((note) => note.episode === episode.id);
  if (record) return { ...record };
  // Never saved: an unsaved note (I8).
  return {
    id: null,
    episode: episode.id,
    creator: episode.creator,
    content: '',
    createdAt: null,
    updatedAt: null,
  };
}

// PUT /api/episodes/:episodeId/notes. The order follows the real server: login (401/403),
// the id and the body (400, every problem listed at once), then the episode lookup (404).
export async function saveNote(episodeId, content) {
  await me();
  const problems = [
    typeof episodeId === 'string' && OBJECT_ID.test(episodeId)
      ? null
      : { field: 'episodeId', message: 'Not a valid id.' },
    content === undefined
      ? { field: 'content', message: 'Content is required.' }
      : checkContent(content),
  ].filter(Boolean);
  if (problems.length > 0) throw validationError(problems);

  const episode = await getEpisode(episodeId);
  const time = new Date().toISOString();
  let record = noteList.find((note) => note.episode === episode.id);
  if (record) {
    // A later save replaces the content; there is still only one note per episode.
    record.content = content;
    record.updatedAt = time;
  } else {
    record = {
      id: newId(),
      episode: episode.id,
      creator: episode.creator,
      content,
      createdAt: time,
      updatedAt: time,
    };
    noteList.push(record);
  }
  return { ...record };
}
