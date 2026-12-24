import { ApiRequestError } from '../api/client.js';
import { me } from './authMocks.js';
import { getDiscoverItem } from './seriesMocks.js';

// Fake versions of the favorites routes in docs/api.md ("Favorites"), used only in mock mode
// (see mockMode.js) while the FYP 1 backend does not exist (Issue #21 D8; the real routes are
// Task 10.12, deferred to FYP 2). They return the same shapes and throw the same
// ApiRequestError codes as the real API, so the screens cannot tell the difference.
//
// Everything lives in memory (Task 185 decision F1): favorites are lost when the page reloads.
// Nothing is written to localStorage, so FYP 1 never pretends that favorites survive a
// refresh; that check is FYP 2 work.
//
// Each logged-in user has their own list (decision F2). The user comes from the mock session
// (me() in authMocks.js), so a call without a login gives 401 UNAUTHENTICATED and a suspended
// account gives 403 ACCOUNT_SUSPENDED, like the real API.

// { "<user id>": [{ series: "<series id>", createdAt: "<ISO date>" }, ...] }
let favoritesByUser = {};

// Empties every list, as a page reload does. Used by the tests.
export function resetFavoritesMocks() {
  favoritesByUser = {};
}

function apiError(status, code, message, details = null) {
  return new ApiRequestError({ status, code, message, details, data: { code, message, details } });
}

// Ids in paths must look like ObjectIds (docs/api.md, I8): otherwise 400, before any lookup.
const OBJECT_ID = /^[0-9a-f]{24}$/i;

function checkSeriesId(seriesId) {
  if (typeof seriesId !== 'string' || !OBJECT_ID.test(seriesId)) {
    throw apiError(400, 'VALIDATION_ERROR', 'Some fields are not valid.', [
      { field: 'seriesId', message: 'Not a valid id.' },
    ]);
  }
}

// The order every route follows, like the real server: login (401/403), then the id (400),
// then the lookup (404).
async function listOf() {
  const user = await me();
  favoritesByUser[user.id] ??= [];
  return favoritesByUser[user.id];
}

// POST /api/favorites/:seriesId: adds a series to the user's favorites.
//   - The series must have at least one published episode, otherwise 404 NOT_FOUND.
//   - Adding it again is harmless: still one favorite, and the original createdAt is returned.
export async function addFavorite(seriesId) {
  const list = await listOf();
  checkSeriesId(seriesId);
  if (!getDiscoverItem(seriesId)) throw apiError(404, 'NOT_FOUND', 'Series not found.');

  let favorite = list.find((item) => item.series === seriesId);
  if (!favorite) {
    favorite = { series: seriesId, createdAt: new Date().toISOString() };
    list.push(favorite);
  }
  return { favorite: { ...favorite } };
}

// DELETE /api/favorites/:seriesId: removes a series from the user's favorites.
// Always 204 (here: undefined), also when the series was not a favorite or does not exist.
export async function removeFavorite(seriesId) {
  const list = await listOf();
  checkSeriesId(seriesId);
  const index = list.findIndex((item) => item.series === seriesId);
  if (index !== -1) list.splice(index, 1);
}

// GET /api/favorites: the user's favorite series, newest favorite first. Each item is a
// Discover item plus favoritedAt. Series that no longer have a published episode are left out.
export async function listFavorites() {
  const list = await listOf();
  // The list keeps the order favorites were added in, so two added in the same millisecond
  // still come out newest first.
  const favorites = list
    .map((favorite, order) => {
      const item = getDiscoverItem(favorite.series);
      return item ? { item: { ...item, favoritedAt: favorite.createdAt }, order } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.item.favoritedAt.localeCompare(a.item.favoritedAt) || b.order - a.order)
    .map(({ item }) => item);
  return { favorites };
}
