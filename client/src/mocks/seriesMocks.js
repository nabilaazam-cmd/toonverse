import { ApiRequestError } from '../api/client.js';
import { me } from './authMocks.js';

// Fake versions of the series and episode routes in docs/api.md ("Series" and "Episodes"),
// used only in mock mode (see mockMode.js) while the FYP 1 backend does not exist
// (Issue #21 D8). They return the same shapes and throw the same ApiRequestError codes as
// the real API, so the screens cannot tell the difference.
//
// Everything lives in memory: changes are lost when the page reloads (FYP 1 decision; keeping
// them after a refresh is FYP 2 work). Nothing is written to localStorage.
//
// Temporary mock assumptions (Task 4.10 review, not part of the API contract):
//   - lastEditedEpisode is { id, number, title, lastSavedAt } or null (docs/api.md open item 1).
//   - The dashboard list is sorted by updatedAt, newest first, then by createdAt, newest first
//     (docs/api.md open item 3).
//   - A series' updatedAt changes only when the series itself is changed (PATCH), not when its
//     episodes change.
//   - Reordering renumbers the episodes but does not change their updatedAt.
//   - INVALID_INPUT and 413 PAYLOAD_TOO_LARGE are server protections and are not imitated here.

// The demo user Ayesha Khan from authMocks.js owns both demo series.
const AYESHA_ID = '6730f1a2b3c4d5e6f7a8b9c0';

// Demo data. Moonlit Bakery uses the ids and dates of the docs/api.md examples (Task 4.10
// review): two draft episodes, and only episode 1 has been saved. The second series is
// mock-only placeholder content: its episode numbers 1, 3 and 4 show the gap a delete leaves.
const SEED_SERIES = [
  {
    id: '6730f2c4d5e6f7a8b9c0d1e2',
    creator: AYESHA_ID,
    title: 'Moonlit Bakery',
    description: 'A baker who can only open her shop at night.',
    createdAt: '2026-11-10T09:05:00.000Z',
    updatedAt: '2026-11-10T09:05:00.000Z',
  },
  {
    id: '6730f2c4d5e6f7a8b9c0d1e3',
    creator: AYESHA_ID,
    title: '[Mock] Second demo series',
    description: 'Placeholder demo content for mock mode only.',
    createdAt: '2026-11-08T14:00:00.000Z',
    updatedAt: '2026-11-09T16:30:00.000Z',
  },
];

const SEED_EPISODES = [
  {
    id: '6730f3e6f7a8b9c0d1e2f3a4',
    series: '6730f2c4d5e6f7a8b9c0d1e2',
    creator: AYESHA_ID,
    number: 1,
    title: '',
    status: 'draft',
    publishedAt: null,
    lastSavedAt: '2026-11-10T09:30:00.000Z',
    createdAt: '2026-11-10T09:10:00.000Z',
    updatedAt: '2026-11-10T09:10:00.000Z',
  },
  {
    id: '6730f4a8b9c0d1e2f3a4b5c6',
    series: '6730f2c4d5e6f7a8b9c0d1e2',
    creator: AYESHA_ID,
    number: 2,
    title: '',
    status: 'draft',
    publishedAt: null,
    lastSavedAt: null,
    // Mock placeholder: docs/api.md gives no dates for this episode.
    createdAt: '2026-11-10T09:15:00.000Z',
    updatedAt: '2026-11-10T09:15:00.000Z',
  },
  {
    id: '6730f6c0d1e2f3a4b5c6d7e8',
    series: '6730f2c4d5e6f7a8b9c0d1e3',
    creator: AYESHA_ID,
    number: 1,
    title: '[Mock] Pilot',
    status: 'published',
    publishedAt: '2026-11-09T10:00:00.000Z',
    lastSavedAt: '2026-11-09T09:40:00.000Z',
    createdAt: '2026-11-08T14:10:00.000Z',
    updatedAt: '2026-11-09T09:40:00.000Z',
  },
  {
    id: '6730f7d1e2f3a4b5c6d7e8f9',
    series: '6730f2c4d5e6f7a8b9c0d1e3',
    creator: AYESHA_ID,
    number: 3,
    title: '[Mock] Episode three',
    status: 'unpublished',
    publishedAt: '2026-11-09T11:00:00.000Z',
    lastSavedAt: '2026-11-09T15:10:00.000Z',
    createdAt: '2026-11-08T15:00:00.000Z',
    updatedAt: '2026-11-09T15:10:00.000Z',
  },
  {
    id: '6730f8e2f3a4b5c6d7e8f9a0',
    series: '6730f2c4d5e6f7a8b9c0d1e3',
    creator: AYESHA_ID,
    number: 4,
    title: '',
    status: 'draft',
    publishedAt: null,
    lastSavedAt: null,
    createdAt: '2026-11-09T16:00:00.000Z',
    updatedAt: '2026-11-09T16:00:00.000Z',
  },
];

// The current data. Each record is a copy, so the seeds above never change.
let seriesList = [];
let episodeList = [];

// Puts the demo data back. It runs once when the module loads (a page reload therefore starts
// fresh); tests also call it so every test starts from the same data.
export function resetSeriesMocks() {
  seriesList = SEED_SERIES.map((record) => ({ ...record }));
  episodeList = SEED_EPISODES.map((record) => ({ ...record }));
}
resetSeriesMocks();

// ---------- helpers ----------

// Builds the same error request() throws for an API error in the shared error format.
function apiError(status, code, message, details = null) {
  return new ApiRequestError({ status, code, message, details, data: { code, message, details } });
}

function validationError(details) {
  return apiError(400, 'VALIDATION_ERROR', 'Some fields are not valid.', details);
}

function notFound(what) {
  return apiError(404, 'NOT_FOUND', `${what} not found.`);
}

// A new id in the same form as a MongoDB ObjectId: 24 hexadecimal characters.
function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

function now() {
  return new Date().toISOString();
}

// Ids in paths must look like ObjectIds (docs/api.md, I8): otherwise 400, before any lookup.
const OBJECT_ID = /^[0-9a-f]{24}$/i;

function checkId(field, value) {
  return typeof value === 'string' && OBJECT_ID.test(value)
    ? null
    : { field, message: 'Not a valid id.' };
}

// Field rules from docs/api.md. Text is trimmed before its length is checked.
// Each returns a { field, message } problem, or null when the value is fine.
function checkSeriesTitle(title) {
  if (typeof title !== 'string' || title.trim().length < 1 || title.trim().length > 100) {
    return { field: 'title', message: 'Title must be 1 to 100 characters.' };
  }
  return null;
}

function checkDescription(description) {
  if (typeof description !== 'string' || description.trim().length > 1000) {
    return { field: 'description', message: 'Description must be at most 1000 characters.' };
  }
  return null;
}

function checkEpisodeTitle(title) {
  if (typeof title !== 'string' || title.trim().length > 100) {
    return { field: 'title', message: 'Title must be at most 100 characters.' };
  }
  return null;
}

// Throws one VALIDATION_ERROR listing every problem found, or does nothing when there are none.
function throwIfProblems(problems) {
  const found = problems.filter(Boolean);
  if (found.length > 0) throw validationError(found);
}

// The order every route follows, like the real server: login (401/403), then the request
// itself (ids and body, 400), then the lookup (404). Someone else's series or episode is
// reported as missing, exactly like one that does not exist (docs/api.md).
async function currentUserId() {
  const user = await me();
  return user.id;
}

function findOwnSeries(userId, seriesId) {
  const record = seriesList.find((item) => item.id === seriesId && item.creator === userId);
  if (!record) throw notFound('Series');
  return record;
}

function findOwnEpisode(userId, episodeId) {
  const record = episodeList.find((item) => item.id === episodeId && item.creator === userId);
  if (!record) throw notFound('Episode');
  return record;
}

function episodesOf(seriesId) {
  return episodeList
    .filter((episode) => episode.series === seriesId)
    .sort((a, b) => a.number - b.number);
}

// The most recently saved episode of a series, as { id, number, title, lastSavedAt },
// or null when none has been saved yet (docs/api.md open item 1).
function lastEditedEpisodeOf(seriesId) {
  const saved = episodesOf(seriesId).filter((episode) => episode.lastSavedAt !== null);
  if (saved.length === 0) return null;
  const latest = saved.reduce((best, episode) =>
    episode.lastSavedAt > best.lastSavedAt ? episode : best,
  );
  return {
    id: latest.id,
    number: latest.number,
    title: latest.title,
    lastSavedAt: latest.lastSavedAt,
  };
}

// ---------- series ----------

// POST /api/series
export async function createSeries({ title, description } = {}) {
  const userId = await currentUserId();
  throwIfProblems([
    checkSeriesTitle(title),
    description === undefined ? null : checkDescription(description),
  ]);
  const time = now();
  const record = {
    id: newId(),
    creator: userId,
    title: title.trim(),
    description: description === undefined ? '' : description.trim(),
    createdAt: time,
    updatedAt: time,
  };
  seriesList.push(record);
  return { ...record };
}

// GET /api/series/mine: the user's series with episodeCount and lastEditedEpisode,
// most recently updated first, then most recently created first.
export async function listMySeries() {
  const userId = await currentUserId();
  return seriesList
    .filter((record) => record.creator === userId)
    .sort(
      (a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.createdAt.localeCompare(a.createdAt),
    )
    .map((record) => ({
      ...record,
      episodeCount: episodesOf(record.id).length,
      lastEditedEpisode: lastEditedEpisodeOf(record.id),
    }));
}

// GET /api/series/:seriesId
export async function getSeries(seriesId) {
  const userId = await currentUserId();
  throwIfProblems([checkId('seriesId', seriesId)]);
  return { ...findOwnSeries(userId, seriesId) };
}

// PATCH /api/series/:seriesId: send title, description or both. An empty change is rejected.
export async function updateSeries(seriesId, { title, description } = {}) {
  const userId = await currentUserId();
  const nothingSent = title === undefined && description === undefined;
  throwIfProblems([
    checkId('seriesId', seriesId),
    nothingSent ? { field: 'body', message: 'Send a title, a description, or both.' } : null,
    title === undefined ? null : checkSeriesTitle(title),
    description === undefined ? null : checkDescription(description),
  ]);
  const record = findOwnSeries(userId, seriesId);
  if (title !== undefined) record.title = title.trim();
  if (description !== undefined) record.description = description.trim();
  record.updatedAt = now();
  return { ...record };
}

// DELETE /api/series/:seriesId: also deletes the series' episodes. Returns nothing (204).
export async function deleteSeries(seriesId) {
  const userId = await currentUserId();
  throwIfProblems([checkId('seriesId', seriesId)]);
  findOwnSeries(userId, seriesId);
  seriesList = seriesList.filter((record) => record.id !== seriesId);
  episodeList = episodeList.filter((episode) => episode.series !== seriesId);
}

// ---------- episodes ----------

// POST /api/series/:seriesId/episodes: a new draft numbered the highest number plus 1.
export async function createEpisode(seriesId, { title } = {}) {
  const userId = await currentUserId();
  throwIfProblems([
    checkId('seriesId', seriesId),
    title === undefined ? null : checkEpisodeTitle(title),
  ]);
  findOwnSeries(userId, seriesId);
  const highest = episodesOf(seriesId).reduce((max, episode) => Math.max(max, episode.number), 0);
  const time = now();
  const record = {
    id: newId(),
    series: seriesId,
    creator: userId,
    number: highest + 1,
    title: title === undefined ? '' : title.trim(),
    status: 'draft',
    publishedAt: null,
    lastSavedAt: null,
    createdAt: time,
    updatedAt: time,
  };
  episodeList.push(record);
  return { ...record };
}

// GET /api/series/:seriesId/episodes: sorted by number.
export async function listEpisodes(seriesId) {
  const userId = await currentUserId();
  throwIfProblems([checkId('seriesId', seriesId)]);
  findOwnSeries(userId, seriesId);
  return episodesOf(seriesId).map((episode) => ({ ...episode }));
}

// PUT /api/series/:seriesId/episodes/order: episodeIds must name every episode of the series
// exactly once. The episodes are renumbered 1, 2, 3 ... in that order (I8).
export async function reorderEpisodes(seriesId, episodeIds) {
  const userId = await currentUserId();
  const listProblem = {
    field: 'episodeIds',
    message: 'List every episode of this series exactly once.',
  };
  const wellFormed =
    Array.isArray(episodeIds) &&
    episodeIds.every((id) => checkId('episodeIds', id) === null) &&
    new Set(episodeIds).size === episodeIds.length;
  throwIfProblems([checkId('seriesId', seriesId), wellFormed ? null : listProblem]);

  findOwnSeries(userId, seriesId);
  const current = episodesOf(seriesId);
  const sameEpisodes =
    current.length === episodeIds.length &&
    current.every((episode) => episodeIds.includes(episode.id));
  if (!sameEpisodes) throw validationError([listProblem]);

  episodeIds.forEach((id, index) => {
    current.find((episode) => episode.id === id).number = index + 1;
  });
  return episodesOf(seriesId).map((episode) => ({ ...episode }));
}

// GET /api/episodes/:episodeId
export async function getEpisode(episodeId) {
  const userId = await currentUserId();
  throwIfProblems([checkId('episodeId', episodeId)]);
  return { ...findOwnEpisode(userId, episodeId) };
}

// PATCH /api/episodes/:episodeId: only the title changes; "" makes the draft untitled again.
export async function updateEpisode(episodeId, { title } = {}) {
  const userId = await currentUserId();
  throwIfProblems([
    checkId('episodeId', episodeId),
    title === undefined
      ? { field: 'title', message: 'Title is required.' }
      : checkEpisodeTitle(title),
  ]);
  const record = findOwnEpisode(userId, episodeId);
  record.title = title.trim();
  record.updatedAt = now();
  return { ...record };
}

// DELETE /api/episodes/:episodeId: the other episodes keep their numbers. Returns nothing (204).
export async function deleteEpisode(episodeId) {
  const userId = await currentUserId();
  throwIfProblems([checkId('episodeId', episodeId)]);
  findOwnEpisode(userId, episodeId);
  episodeList = episodeList.filter((episode) => episode.id !== episodeId);
}

// ---------- Discover-only demo series ----------

// 12 demo series that exist only for the public pages in mock mode (Discover, the series
// reader and the Reader view). They never appear in a creator's private dashboard list.
//
// Each has one published episode with 3 panels, except Demo Webcomic 1 (Task 182 decisions E2
// and E3), which shows the Reader view's Previous and Next:
//   - episodes 1, 3 and 4 are published, and episode 3 has 20 panels;
//   - episode 2 is unpublished (it keeps the publishedAt date from when it was published),
//     so Previous and Next skip it and it can never be read.
const DEMO_CREATOR = { id: 'd18000000000000000000000', name: 'ToonVerse Creator' };

function demoDate(day, hour = 12) {
  return new Date(Date.UTC(2026, 11, day, hour, 0, 0)).toISOString();
}

const DEMO_SERIES = Array.from({ length: 12 }, (_, index) => ({
  id: `d180000000000000000000${String(index + 1).padStart(2, '0')}`,
  title: `Demo Webcomic ${index + 1}`,
  description: 'A published mock series for Discover pagination.',
}));

// The demo episodes, in the same form as the seed episodes above, plus panelCount: the number
// of panel images the mock Reader view shows (Task 182 decision E1).
const DEMO_EPISODES = DEMO_SERIES.flatMap((series, index) => {
  const episodeOne = {
    // The id the Discover card used for this episode before Task 182, kept unchanged.
    id: `e180000000000000000000${String(index + 1).padStart(2, '0')}`,
    series: series.id,
    number: 1,
    title: 'Episode 1',
    status: 'published',
    publishedAt: demoDate(11 - index),
    panelCount: 3,
  };
  if (index > 0) return [episodeOne];

  const episode = (number, status, publishedAt, panelCount) => ({
    id: `e180000000000000000001${String(number).padStart(2, '0')}`,
    series: series.id,
    number,
    title: `Episode ${number}`,
    status,
    publishedAt,
    panelCount,
  });
  return [
    { ...episodeOne, publishedAt: demoDate(9), panelCount: 4 },
    episode(2, 'unpublished', demoDate(9, 18), 3),
    episode(3, 'published', demoDate(10), 20),
    episode(4, 'published', demoDate(11), 3),
  ];
});

// The public fields of an episode (docs/api.md "Public reader objects").
function publicEpisode({ id, number, title, publishedAt }) {
  return { id, number, title, publishedAt };
}

// The published episodes of a series, demo or real, in number order.
function publishedEpisodesOf(seriesId) {
  return [...DEMO_EPISODES, ...episodeList]
    .filter((episode) => episode.series === seriesId && episode.status === 'published')
    .sort((a, b) => a.number - b.number);
}

// GET /api/discover: public list of series with at least one published episode.
// The demo series' Discover items, built from their published episodes.
const DISCOVER_DEMO_SERIES = DEMO_SERIES.map((series) => {
  const published = publishedEpisodesOf(series.id);
  const latest = published.reduce((best, episode) =>
    episode.publishedAt > best.publishedAt ? episode : best,
  );
  return {
    series: { ...series },
    creator: { ...DEMO_CREATOR },
    latestEpisode: publicEpisode(latest),
    publishedCount: published.length,
  };
});

export async function getDiscoverSeries({ page = 1, limit = 12 } = {}) {
  throwIfProblems([
    Number.isInteger(page) && page >= 1
      ? null
      : { field: 'page', message: 'Page must be an integer of at least 1.' },
    Number.isInteger(limit) && limit >= 1 && limit <= 24
      ? null
      : { field: 'limit', message: 'Limit must be an integer from 1 to 24.' },
  ]);

  const realItems = seriesList.flatMap((series) => {
    const publishedEpisodes = episodesOf(series.id)
      .filter((episode) => episode.status === 'published' && episode.publishedAt)
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

    if (publishedEpisodes.length === 0) return [];

    const latest = publishedEpisodes[0];

    return [{
      series: {
        id: series.id,
        title: series.title,
        description: series.description,
      },
      creator: {
        id: series.creator,
        name: series.creator === AYESHA_ID ? 'Ayesha Khan' : 'ToonVerse Creator',
      },
      latestEpisode: {
        id: latest.id,
        number: latest.number,
        title: latest.title,
        publishedAt: latest.publishedAt,
      },
      publishedCount: publishedEpisodes.length,
    }];
  });

  const items = [...realItems, ...DISCOVER_DEMO_SERIES].sort(
    (a, b) =>
      b.latestEpisode.publishedAt.localeCompare(a.latestEpisode.publishedAt),
  );

  const start = (page - 1) * limit;

  return {
    items: items.slice(start, start + limit),
    page,
    limit,
    hasMore: start + limit < items.length,
  };
}

// The Discover item of one series (docs/api.md "Public reader objects"), built the same way as
// the items getDiscoverSeries() lists, or null when the series does not exist or has no
// published episode. The FYP 1 favorites mock (favoritesMocks.js, Task 10.14) uses it to check
// that a series can be favorited and to build the Favorites list.
export function getDiscoverItem(seriesId) {
  const demo = DISCOVER_DEMO_SERIES.find((item) => item.series.id === seriesId);
  if (demo) {
    return {
      series: { ...demo.series },
      creator: { ...demo.creator },
      latestEpisode: { ...demo.latestEpisode },
      publishedCount: demo.publishedCount,
    };
  }

  const record = seriesList.find((item) => item.id === seriesId);
  if (!record) return null;
  const published = episodesOf(record.id).filter(
    (episode) => episode.status === 'published' && episode.publishedAt,
  );
  if (published.length === 0) return null;
  const latest = published.reduce((best, episode) =>
    episode.publishedAt > best.publishedAt ? episode : best,
  );

  return {
    series: { id: record.id, title: record.title, description: record.description },
    creator: {
      id: record.creator,
      name: record.creator === AYESHA_ID ? 'Ayesha Khan' : 'ToonVerse Creator',
    },
    latestEpisode: publicEpisode(latest),
    publishedCount: published.length,
  };
}

// ---------- public reading ----------

// GET /api/read/series/:seriesId (docs/api.md "Public reading", Tasks 10.7 and 10.10): a series
// and its published episodes for the series reader page. It is public, so it works for guests
// and never checks who is logged in.
//   - Only episodes whose status is 'published' are listed, in number order. Drafts and
//     unpublished episodes never appear, not even to their owner, and not even when an
//     unpublished episode still has a publishedAt date.
//   - A series with no published episode gives 404 NOT_FOUND, exactly like one that does not
//     exist (S12); a badly formatted id gives 400 VALIDATION_ERROR.
//   - Only the public fields are returned: never status, lastSavedAt or other draft details.
// The 12 Discover-only demo series above can be opened too (Task 181 decision D3), with their
// published episodes.
export async function getReadSeries(seriesId) {
  throwIfProblems([checkId('seriesId', seriesId)]);

  const demo = DEMO_SERIES.find((item) => item.id === seriesId);
  if (demo) {
    return {
      series: { ...demo, creator: { ...DEMO_CREATOR } },
      episodes: publishedEpisodesOf(demo.id).map(publicEpisode),
    };
  }

  const record = seriesList.find((item) => item.id === seriesId);
  const published = record ? publishedEpisodesOf(record.id) : [];
  if (published.length === 0) throw notFound('Series');

  return {
    series: {
      id: record.id,
      title: record.title,
      description: record.description,
      // The same public name as on the Discover cards (getDiscoverSeries above).
      creator: {
        id: record.creator,
        name: record.creator === AYESHA_ID ? 'Ayesha Khan' : 'ToonVerse Creator',
      },
    },
    episodes: published.map(publicEpisode),
  };
}

// A placeholder panel image for mock mode (Task 182 decision E1): a simple SVG as a data: URL,
// so the Reader view has pictures without real rendered images (Tasks 9.3 and 10.1) or any
// network request. Each panel has its own soft colour and says which panel it is.
function panelImage(episode, panel, panelCount) {
  const hue = (panel * 47) % 360;
  const label = `Episode ${episode.number} · Panel ${panel} of ${panelCount}`;
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">' +
    `<rect width="800" height="1000" fill="hsl(${hue}, 55%, 88%)"/>` +
    '<rect x="24" y="24" width="752" height="952" fill="none" stroke="#1b2230" stroke-width="6"/>' +
    '<text x="400" y="510" text-anchor="middle" font-family="sans-serif" font-size="44" ' +
    `fill="#1b2230">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// GET /api/read/episodes/:episodeId (docs/api.md "Public reading", Tasks 10.7 and 10.11): one
// published episode for the Reader view. Public, like getReadSeries above.
//   - images: the episode's panel images, in panel order. Episodes without a panelCount (the
//     seed episodes) get 3 panels.
//   - previousEpisodeId and nextEpisodeId: the nearest published episode before and after it
//     in the same series, by number; unpublished episodes and drafts are skipped. null at
//     either end.
//   - A draft, an unpublished or a missing episode gives 404 NOT_FOUND; a badly formatted id
//     gives 400 VALIDATION_ERROR.
export async function getReadEpisode(episodeId) {
  throwIfProblems([checkId('episodeId', episodeId)]);

  const record = [...DEMO_EPISODES, ...episodeList].find((item) => item.id === episodeId);
  if (!record || record.status !== 'published') throw notFound('Episode');

  const siblings = publishedEpisodesOf(record.series);
  const index = siblings.findIndex((episode) => episode.id === record.id);
  const panelCount = record.panelCount ?? 3;

  return {
    episode: { ...publicEpisode(record), series: record.series },
    images: Array.from({ length: panelCount }, (_, panel) =>
      panelImage(record, panel + 1, panelCount),
    ),
    previousEpisodeId: siblings[index - 1]?.id ?? null,
    nextEpisodeId: siblings[index + 1]?.id ?? null,
  };
}
