import { describe, expect, it } from 'vitest';
import { canRedo, canUndo, commit, createHistory, HISTORY_LIMIT, redo, undo } from './history.js';
import { addLayer, renameLayer, sceneReducer, setLayerOpacity } from './sceneReducer.js';

// Task 6.6: undo, redo, branch reset, the 50-step cap, invalid input and that nothing given to
// the history is ever changed.

// Freezes an object and everything inside it, so any attempt to change it throws.
function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

// A frozen scene in the 6.3 format with one layer; the label tells scenes apart in failures.
function makeScene(label) {
  return deepFreeze({
    formatVersion: 1,
    width: 800,
    height: 1200,
    layers: [{ id: 'layer-a', name: label, visible: true, locked: false, opacity: 1, shapes: [] }],
  });
}

// A frozen history that has committed every scene after the first.
function historyOf(scenes) {
  let history = deepFreeze(createHistory(scenes[0]));
  for (const scene of scenes.slice(1)) {
    history = deepFreeze(commit(history, scene));
  }
  return history;
}

const NOT_SCENES = [null, undefined, [], [makeScene('array')], 'scene', 7, true, () => {}];

describe('createHistory', () => {
  it('starts with the scene and nothing to undo or redo', () => {
    const scene = makeScene('A');
    const history = createHistory(scene);

    expect(history).toEqual({ past: [], present: scene, future: [] });
    expect(history.present).toBe(scene);
    expect(canUndo(history)).toBe(false);
    expect(canRedo(history)).toBe(false);
  });

  it('throws a TypeError when the scene is not a scene object', () => {
    for (const value of [...NOT_SCENES, new Date(), new Map()]) {
      expect(() => createHistory(value)).toThrow(TypeError);
      expect(() => createHistory(value)).toThrow('createHistory needs a scene object');
    }
  });

  it('accepts a plain object without a prototype', () => {
    const scene = Object.assign(Object.create(null), makeScene('A'));

    expect(createHistory(scene).present).toBe(scene);
  });

  it('gives each history its own arrays', () => {
    const scene = makeScene('A');

    expect(createHistory(scene).past).not.toBe(createHistory(scene).past);
  });
});

describe('commit', () => {
  it('records the scene as present and moves the old present to past', () => {
    const [a, b] = [makeScene('A'), makeScene('B')];
    const history = commit(historyOf([a]), b);

    expect(history.past).toEqual([a]);
    expect(history.past[0]).toBe(a);
    expect(history.present).toBe(b);
    expect(history.future).toEqual([]);
  });

  it('keeps the committed scene object itself, without copying it', () => {
    const [a, b, c] = [makeScene('A'), makeScene('B'), makeScene('C')];
    const history = historyOf([a, b, c]);

    expect(history.past[0]).toBe(a);
    expect(history.past[1]).toBe(b);
    expect(history.present).toBe(c);
  });

  it('returns the same history when the scene is already present', () => {
    const [a, b] = [makeScene('A'), makeScene('B')];
    const undone = deepFreeze(undo(historyOf([a, b])));

    expect(commit(undone, a)).toBe(undone);
    expect(canRedo(commit(undone, a))).toBe(true);
  });

  it('records an equal but different scene object, because scenes are compared by reference', () => {
    const history = historyOf([makeScene('A')]);
    const copy = makeScene('A');

    expect(commit(history, copy).present).toBe(copy);
    expect(commit(history, copy).past).toHaveLength(1);
  });

  it('returns the same history for null, undefined, arrays and other values', () => {
    const history = historyOf([makeScene('A'), makeScene('B')]);

    for (const value of NOT_SCENES) {
      expect(commit(history, value)).toBe(history);
    }
  });

  it('never changes the history or scenes it is given', () => {
    const [a, b] = [makeScene('A'), makeScene('B')];
    const history = historyOf([a]);

    expect(() => commit(history, b)).not.toThrow();
    expect(history).toEqual({ past: [], present: a, future: [] });
  });
});

describe('undo and redo', () => {
  it('undo brings back the previous scene and redo returns to it', () => {
    const [a, b, c] = [makeScene('A'), makeScene('B'), makeScene('C')];
    const history = historyOf([a, b, c]);

    const once = deepFreeze(undo(history));
    expect(once.present).toBe(b);
    expect(once.past).toEqual([a]);
    expect(once.future).toEqual([c]);

    const twice = deepFreeze(undo(once));
    expect(twice.present).toBe(a);
    expect(twice.past).toEqual([]);
    expect(twice.future[0]).toBe(b);
    expect(twice.future[1]).toBe(c);

    const back = deepFreeze(redo(twice));
    expect(back.present).toBe(b);
    expect(back.future).toEqual([c]);

    const latest = redo(back);
    expect(latest.present).toBe(c);
    expect(latest.past[0]).toBe(a);
    expect(latest.past[1]).toBe(b);
    expect(latest.future).toEqual([]);
  });

  it('undo returns the same history when there is nothing to undo', () => {
    const history = historyOf([makeScene('A')]);

    expect(undo(history)).toBe(history);
  });

  it('redo returns the same history when there is nothing to redo', () => {
    const history = historyOf([makeScene('A'), makeScene('B')]);

    expect(redo(history)).toBe(history);
  });

  it('never changes the history it is given', () => {
    const history = historyOf([makeScene('A'), makeScene('B')]);
    const undone = deepFreeze(undo(history));

    expect(() => redo(undone)).not.toThrow();
    expect(undone.future).toHaveLength(1);
    expect(history.future).toHaveLength(0);
  });
});

describe('branch reset', () => {
  it('a commit after undo clears the scenes that could be redone', () => {
    const [a, b, c, d] = [makeScene('A'), makeScene('B'), makeScene('C'), makeScene('D')];
    const undone = deepFreeze(undo(undo(historyOf([a, b, c]))));

    expect(canRedo(undone)).toBe(true);

    const branched = commit(undone, d);
    expect(branched.past).toEqual([a]);
    expect(branched.present).toBe(d);
    expect(branched.future).toEqual([]);
    expect(canRedo(branched)).toBe(false);
    expect(redo(branched)).toBe(branched);
  });
});

describe('the 50-step cap', () => {
  const scenes = Array.from({ length: HISTORY_LIMIT + 2 }, (_, index) => makeScene(`S${index}`));

  it('keeps at most 50 past scenes', () => {
    expect(HISTORY_LIMIT).toBe(50);
    expect(historyOf(scenes.slice(0, HISTORY_LIMIT + 1)).past).toHaveLength(HISTORY_LIMIT);
  });

  it('drops the oldest past scene when a commit goes over the cap', () => {
    const history = historyOf(scenes);

    expect(history.past).toHaveLength(HISTORY_LIMIT);
    expect(history.past[0]).toBe(scenes[1]);
    expect(history.past).not.toContain(scenes[0]);
    expect(history.present).toBe(scenes[HISTORY_LIMIT + 1]);
  });

  it('allows 50 undos, ignores a 51st, then 50 redos return to the latest scene', () => {
    let history = historyOf(scenes);

    for (let step = 0; step < HISTORY_LIMIT; step += 1) {
      history = deepFreeze(undo(history));
    }
    expect(history.present).toBe(scenes[1]);
    expect(history.future).toHaveLength(HISTORY_LIMIT);
    expect(canUndo(history)).toBe(false);
    expect(undo(history)).toBe(history);

    for (let step = 0; step < HISTORY_LIMIT; step += 1) {
      history = deepFreeze(redo(history));
    }
    expect(history.present).toBe(scenes[HISTORY_LIMIT + 1]);
    expect(history.past).toHaveLength(HISTORY_LIMIT);
    expect(history.past[0]).toBe(scenes[1]);
    expect(canRedo(history)).toBe(false);
  });
});

describe('canUndo and canRedo', () => {
  it('report whether undo and redo would change anything', () => {
    const start = historyOf([makeScene('A')]);
    const committed = commit(start, makeScene('B'));
    const undone = undo(committed);

    expect([canUndo(start), canRedo(start)]).toEqual([false, false]);
    expect([canUndo(committed), canRedo(committed)]).toEqual([true, false]);
    expect([canUndo(undone), canRedo(undone)]).toEqual([false, true]);
    expect([canUndo(redo(undone)), canRedo(redo(undone))]).toEqual([true, false]);
  });
});

describe('with the scene reducer', () => {
  // How the useCanvasEditor hook (Task 6.7) is expected to use the history.
  const apply = (history, action) => commit(history, sceneReducer(history.present, action));

  it('a layer action can be undone and redone', () => {
    const start = historyOf([makeScene('Layer 1')]);
    const renamed = deepFreeze(apply(start, renameLayer('layer-a', 'Sky')));

    expect(renamed.present.layers[0].name).toBe('Sky');
    expect(undo(renamed).present).toBe(start.present);
    expect(redo(undo(renamed)).present).toBe(renamed.present);
  });

  it('an action the reducer refuses or that changes nothing adds no undo step', () => {
    const start = deepFreeze(apply(historyOf([makeScene('Layer 1')]), addLayer({ id: 'layer-b' })));
    const undone = deepFreeze(undo(start));

    expect(apply(start, renameLayer('missing', 'Sky'))).toBe(start);
    expect(apply(start, setLayerOpacity('layer-a', 1))).toBe(start);
    expect(apply(undone, renameLayer('layer-a', '   '))).toBe(undone);
    expect(canRedo(apply(undone, renameLayer('layer-a', '   ')))).toBe(true);
  });
});
