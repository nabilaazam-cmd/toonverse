// The local recovery draft store (Task 8.16, D10): keeps unsaved drawing changes in the browser's
// IndexedDB, so that a crash or a closed tab does not lose them.
//
// This file only reads and writes drafts. The save manager (Task 8.6) will decide when: it saves a
// draft after a change and clears it after a successful save. Task 8.17 will offer the drafts to the user.
//
// A draft has seven fields:
//   userId, panelId  whose draft it is and for which panel. There is one draft per user and panel, so
//                    another member on a shared laptop is never offered someone else's draft.
//   episodeId        the panel's episode, to find all drafts of an episode.
//   baseVersion      the panel's version on the server that the changes were made on.
//   changeCounter    the save manager's count of changes, up to and including this drawing.
//   scene            the drawing, kept exactly as it was given.
//   updatedAt        when the draft was stored, as an ISO date text. This file fills it in.
//
// Guests have no user id, so their drawings are refused and never stored (D1).
//
// Every function returns a promise. It rejects with:
//   RecoveryStoreError  the browser's storage is missing, blocked or full. Drawing and saving to the
//                       server must go on; the caller shows the error's message as a warning.
//   TypeError           the caller passed wrong values, for example no user id. Nothing was stored.

const DATABASE_NAME = 'toonverse-recovery';
const DATABASE_VERSION = 1;
const STORE_NAME = 'drafts';
const EPISODE_INDEX = 'byUserAndEpisode';

// cause is the browser's own error, for example a QuotaExceededError when the storage is full.
export class RecoveryStoreError extends Error {
  constructor(cause) {
    super('Recovery copy unavailable on this device', { cause });
    this.name = 'RecoveryStoreError';
    this.code = 'RECOVERY_UNAVAILABLE';
  }
}

function requireId(name, value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`A recovery draft needs a ${name}`);
  }
}

function requireCount(name, value) {
  if (!Number.isInteger(value) || value < 0) {
    throw new TypeError(`${name} must be a whole number, 0 or more`);
  }
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    // Without IndexedDB, or when the browser blocks it, this line throws and the promise rejects.
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    // Runs only the first time, when the database does not exist yet.
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE_NAME, {
        keyPath: ['userId', 'panelId'],
      });
      store.createIndex(EPISODE_INDEX, ['userId', 'episodeId']);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Runs one transaction: a group of steps that all happen, or none do. startWork(store) starts the steps
// and returns the first request, whose result is the answer.
// The promise resolves only when the whole transaction is complete. A single request can succeed and
// the transaction still fail afterwards, for example because the disk is full.
async function runTransaction(mode, startWork) {
  let database;
  try {
    database = await openDatabase();
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      const request = startWork(transaction.objectStore(STORE_NAME));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch (error) {
    throw new RecoveryStoreError(error);
  } finally {
    database?.close();
  }
}

// Adds the draft, or replaces the one this user already has for the panel.
export async function saveDraft({ userId, episodeId, panelId, baseVersion, changeCounter, scene }) {
  requireId('userId', userId);
  requireId('episodeId', episodeId);
  requireId('panelId', panelId);
  requireCount('baseVersion', baseVersion);
  requireCount('changeCounter', changeCounter);
  if (!scene || typeof scene !== 'object') {
    throw new TypeError('A recovery draft needs a scene');
  }

  const draft = {
    userId,
    episodeId,
    panelId,
    baseVersion,
    changeCounter,
    scene,
    updatedAt: new Date().toISOString(),
  };
  await runTransaction('readwrite', (store) => store.put(draft));
}

// The user's drafts for one episode, or an empty list. Never another user's drafts.
export async function getDrafts(userId, episodeId) {
  requireId('userId', userId);
  requireId('episodeId', episodeId);
  return runTransaction('readonly', (store) =>
    store.index(EPISODE_INDEX).getAll([userId, episodeId]),
  );
}

// After a successful save: deletes the panel's draft, unless it holds changes newer than the saved ones.
// savedCounter is the change counter of the drawing that was saved.
// The check and the delete are in one transaction, so a newer draft can't be stored between them and
// then be deleted by mistake.
export async function clearSavedDraft(userId, panelId, savedCounter) {
  requireId('userId', userId);
  requireId('panelId', panelId);
  requireCount('savedCounter', savedCounter);
  await runTransaction('readwrite', (store) => {
    const request = store.get([userId, panelId]);
    request.onsuccess = () => {
      const draft = request.result;
      if (draft && draft.changeCounter <= savedCounter) {
        store.delete([userId, panelId]);
      }
    };
    return request;
  });
}

// Deletes the panel's draft whatever it holds, when the user chooses to discard it.
export async function deleteDraft(userId, panelId) {
  requireId('userId', userId);
  requireId('panelId', panelId);
  await runTransaction('readwrite', (store) => store.delete([userId, panelId]));
}
