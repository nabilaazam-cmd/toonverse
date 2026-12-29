import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearSavedDraft,
  deleteDraft,
  getDrafts,
  RecoveryStoreError,
  saveDraft,
} from './recoveryStore.js';

// Task 8.16: storing, finding and deleting recovery drafts, and what happens when storage fails.

// jsdom has no IndexedDB, so these tests use the small stand-in below. It has only what recoveryStore.js
// needs. Like the real one, it answers later (never at once), copies what is stored, runs one
// transaction after another, and keeps a transaction's changes only when it completes.
// It cannot prove how a real browser behaves; that is checked by hand.
//
// To make it fail, a test sets one of these to an error:
//   blockedError  indexedDB.open() throws at once
//   openError     opening the database fails
//   writeError    putting a draft fails
//   commitError   every request succeeds, but the transaction fails at the end
function createFakeIndexedDB() {
  const fake = { openConnections: 0, databaseNames: [], storeNames: [] };
  let store = null; // { keyPath, indexes, records }, created on the first open
  let lastTransaction = Promise.resolve();

  const keyOf = (record, fields) => JSON.stringify(fields.map((field) => record[field]));

  function startTransaction(storeName, mode) {
    const transaction = { error: null };
    const waiting = [];
    let records; // this transaction's own copy

    function ask(work) {
      const request = {};
      waiting.push({ request, work });
      return request;
    }
    function askToWrite(work) {
      if (mode !== 'readwrite') {
        throw new Error('ReadOnlyError');
      }
      return ask(work);
    }

    transaction.objectStore = () => ({
      put(record) {
        const copy = structuredClone(record);
        return askToWrite(() => {
          if (fake.writeError) {
            throw fake.writeError;
          }
          records.set(keyOf(copy, store.keyPath), copy);
        });
      },
      get: (key) => ask(() => structuredClone(records.get(JSON.stringify(key)))),
      delete: (key) => askToWrite(() => void records.delete(JSON.stringify(key))),
      index: (name) => ({
        getAll: (key) =>
          ask(() =>
            structuredClone(
              [...records.values()].filter(
                (record) => keyOf(record, store.indexes[name]) === JSON.stringify(key),
              ),
            ),
          ),
      }),
    });

    lastTransaction = lastTransaction.then(async () => {
      records = new Map(store.records);
      try {
        while (waiting.length > 0) {
          const { request, work } = waiting.shift();
          request.result = work();
          await null;
          request.onsuccess?.();
        }
        if (fake.commitError) {
          throw fake.commitError;
        }
        store.records = records;
        transaction.oncomplete?.();
      } catch (error) {
        transaction.error = error;
        transaction.onabort?.();
      }
    });
    return transaction;
  }

  const database = {
    createObjectStore(name, { keyPath }) {
      fake.storeNames.push(name);
      store = { keyPath, indexes: {}, records: new Map() };
      return {
        createIndex(indexName, fields) {
          store.indexes[indexName] = fields;
        },
      };
    },
    transaction: startTransaction,
    close() {
      fake.openConnections -= 1;
    },
  };

  fake.open = (name) => {
    if (fake.blockedError) {
      throw fake.blockedError;
    }
    fake.databaseNames.push(name);
    const request = {};
    queueMicrotask(() => {
      if (fake.openError) {
        request.error = fake.openError;
        request.onerror();
        return;
      }
      fake.openConnections += 1;
      request.result = database;
      if (!store) {
        request.onupgradeneeded();
      }
      request.onsuccess();
    });
    return request;
  };
  return fake;
}

const NOW = '2026-12-29T10:00:00.000Z';

function makeScene(label) {
  return { formatVersion: 1, width: 800, height: 1200, layers: [{ id: 'layer-a', name: label }] };
}

function makeDraft(overrides = {}) {
  return {
    userId: 'user-1',
    episodeId: 'episode-1',
    panelId: 'panel-1',
    baseVersion: 0,
    changeCounter: 1,
    scene: makeScene('first'),
    ...overrides,
  };
}

let fakeIndexedDB;
beforeEach(() => {
  fakeIndexedDB = createFakeIndexedDB();
  vi.stubGlobal('indexedDB', fakeIndexedDB);
  // Only the date is replaced; the timers stay real.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(NOW) });
});
afterEach(() => {
  // Every test, also the failing-storage ones, must leave no connection open.
  expect(fakeIndexedDB.openConnections).toBe(0);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('saveDraft and getDrafts', () => {
  it('stores a draft with exactly the seven fields, in the agreed database and store', async () => {
    await saveDraft({ ...makeDraft(), somethingElse: 'not stored' });

    expect(await getDrafts('user-1', 'episode-1')).toEqual([{ ...makeDraft(), updatedAt: NOW }]);
    expect(new Set(fakeIndexedDB.databaseNames)).toEqual(new Set(['toonverse-recovery']));
    expect(fakeIndexedDB.storeNames).toEqual(['drafts']);
  });

  it('replaces the draft of the same user and panel', async () => {
    await saveDraft(makeDraft());
    await saveDraft(makeDraft({ baseVersion: 1, changeCounter: 2, scene: makeScene('second') }));

    const drafts = await getDrafts('user-1', 'episode-1');
    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toMatchObject({
      baseVersion: 1,
      changeCounter: 2,
      scene: makeScene('second'),
    });
  });

  it('finds every panel of the episode, and no other episode or user', async () => {
    await saveDraft(makeDraft());
    await saveDraft(makeDraft({ panelId: 'panel-2' }));
    await saveDraft(makeDraft({ panelId: 'panel-3', episodeId: 'episode-2' }));
    await saveDraft(makeDraft({ userId: 'user-2', scene: makeScene('of user 2') }));

    const panelIds = (await getDrafts('user-1', 'episode-1')).map((draft) => draft.panelId);
    expect(panelIds.sort()).toEqual(['panel-1', 'panel-2']);
    const othersDrafts = await getDrafts('user-2', 'episode-1');
    expect(othersDrafts.map((draft) => draft.scene)).toEqual([makeScene('of user 2')]);
  });

  it('gives an empty list when there are no drafts', async () => {
    expect(await getDrafts('user-1', 'episode-1')).toEqual([]);
  });
});

describe('wrong values', () => {
  it.each([undefined, null, '', '  '])(
    'never stores a guest’s drawing (user id %j)',
    async (id) => {
      await expect(saveDraft(makeDraft({ userId: id }))).rejects.toThrow(TypeError);
      await expect(getDrafts(id, 'episode-1')).rejects.toThrow(TypeError);
      await expect(clearSavedDraft(id, 'panel-1', 1)).rejects.toThrow(TypeError);
      await expect(deleteDraft(id, 'panel-1')).rejects.toThrow(TypeError);

      // The database was not even opened.
      expect(fakeIndexedDB.databaseNames).toEqual([]);
    },
  );

  it.each([
    { episodeId: undefined },
    { panelId: '' },
    { baseVersion: undefined },
    { baseVersion: -1 },
    { changeCounter: '1' },
    { changeCounter: NaN },
    { scene: null },
  ])('refuses a draft with %j', async (wrong) => {
    await expect(saveDraft(makeDraft(wrong))).rejects.toThrow(TypeError);
    expect(fakeIndexedDB.databaseNames).toEqual([]);
  });

  it('refuses to clear a draft without a saved counter', async () => {
    await expect(clearSavedDraft('user-1', 'panel-1')).rejects.toThrow(TypeError);
  });
});

describe('clearSavedDraft', () => {
  it.each([
    { stored: 3, saved: 5, left: 0 },
    { stored: 5, saved: 5, left: 0 },
    { stored: 6, saved: 5, left: 1 },
  ])(
    'leaves $left drafts when change $stored is stored and change $saved was saved',
    async ({ stored, saved, left }) => {
      await saveDraft(makeDraft({ changeCounter: stored }));
      await clearSavedDraft('user-1', 'panel-1', saved);
      expect(await getDrafts('user-1', 'episode-1')).toHaveLength(left);
    },
  );

  it('keeps a newer draft that is stored while the old one is being cleared', async () => {
    await saveDraft(makeDraft({ changeCounter: 1 }));
    await Promise.all([
      clearSavedDraft('user-1', 'panel-1', 1),
      saveDraft(makeDraft({ changeCounter: 2 })),
    ]);

    const drafts = await getDrafts('user-1', 'episode-1');
    expect(drafts.map((draft) => draft.changeCounter)).toEqual([2]);
  });

  it('leaves other panels and users alone, and accepts a panel without a draft', async () => {
    await saveDraft(makeDraft({ panelId: 'panel-2' }));
    await saveDraft(makeDraft({ userId: 'user-2' }));
    await clearSavedDraft('user-1', 'panel-1', 9);

    expect(await getDrafts('user-1', 'episode-1')).toHaveLength(1);
    expect(await getDrafts('user-2', 'episode-1')).toHaveLength(1);
  });
});

describe('deleteDraft', () => {
  it('deletes only the chosen draft', async () => {
    await saveDraft(makeDraft({ changeCounter: 7 }));
    await saveDraft(makeDraft({ panelId: 'panel-2' }));
    await saveDraft(makeDraft({ userId: 'user-2' }));
    await deleteDraft('user-1', 'panel-1');

    const drafts = await getDrafts('user-1', 'episode-1');
    expect(drafts.map((draft) => draft.panelId)).toEqual(['panel-2']);
    expect(await getDrafts('user-2', 'episode-1')).toHaveLength(1);
  });
});

describe('storage failures', () => {
  // Checks that the promise rejects with the store's own error, which holds the browser's error.
  async function expectUnavailable(promise, cause) {
    const error = await promise.catch((reason) => reason);
    expect(error).toBeInstanceOf(RecoveryStoreError);
    expect(error.code).toBe('RECOVERY_UNAVAILABLE');
    expect(error.message).toBe('Recovery copy unavailable on this device');
    expect(error.cause).toEqual(cause);
  }

  it('reports a browser without IndexedDB, in every function', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const cause = expect.any(TypeError);
    await expectUnavailable(saveDraft(makeDraft()), cause);
    await expectUnavailable(getDrafts('user-1', 'episode-1'), cause);
    await expectUnavailable(clearSavedDraft('user-1', 'panel-1', 1), cause);
    await expectUnavailable(deleteDraft('user-1', 'panel-1'), cause);
  });

  it.each(['blockedError', 'openError'])('reports blocked storage (%s)', async (kind) => {
    const cause = new DOMException('Not allowed', 'SecurityError');
    fakeIndexedDB[kind] = cause;
    await expectUnavailable(saveDraft(makeDraft()), cause);
  });

  // commitError: the put itself succeeded, so this fails if success is reported too early.
  it.each(['writeError', 'commitError'])(
    'reports full storage and keeps the draft it had (%s)',
    async (kind) => {
      await saveDraft(makeDraft());
      const cause = new DOMException('The storage is full', 'QuotaExceededError');
      fakeIndexedDB[kind] = cause;
      await expectUnavailable(saveDraft(makeDraft({ changeCounter: 2 })), cause);

      fakeIndexedDB[kind] = null;
      const drafts = await getDrafts('user-1', 'episode-1');
      expect(drafts.map((draft) => draft.changeCounter)).toEqual([1]);
    },
  );

  it('works again once the storage does', async () => {
    fakeIndexedDB.openError = new DOMException('Try later', 'UnknownError');
    await expect(saveDraft(makeDraft())).rejects.toThrow(RecoveryStoreError);

    fakeIndexedDB.openError = null;
    await saveDraft(makeDraft());
    expect(await getDrafts('user-1', 'episode-1')).toHaveLength(1);
  });
});
