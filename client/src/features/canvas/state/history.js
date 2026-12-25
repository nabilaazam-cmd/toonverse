// The undo/redo history (Task 6.6): pure functions that remember past scenes, independent of React.
//
// A history is plain data: { past, present, future }.
// - present is the scene shown now.
// - past holds earlier scenes, oldest first, so its last entry is the one undo brings back.
// - future holds undone scenes, and future[0] is the one redo brings back.
//
// Nothing here changes a history or a scene it is given: every change returns a new history, and
// when nothing can happen (nothing to undo or redo, or a commit that changes nothing) the same
// history object comes back. Scenes are stored as they are, never copied, so the scene reducer
// (Task 6.5) keeping untouched layers as the same objects makes 50 past scenes cheap. Scenes are
// compared by reference only (===), never by their contents.
//
// The history does not know about scene actions. The useCanvasEditor hook (Task 6.7) runs an
// action through sceneReducer and commits the result here, for example
// commit(history, sceneReducer(history.present, action)). Because the reducer returns the same
// scene when an action cannot apply, such an action adds no undo step. Each panel keeps its own
// history (Task 7.6).

// The most undo steps kept. A commit beyond this drops the oldest past scene.
export const HISTORY_LIMIT = 50;

// A plain object such as { formatVersion, width, height, layers }; not null, an array, a
// primitive or an instance of a class. Checking the scene format itself is the reducer's job.
function isSceneObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

// Starts a history at the given scene, with nothing to undo or redo. Also used when a different
// scene is loaded. Throws a TypeError when the scene is not an object, because there is no
// history to fall back to.
export function createHistory(scene) {
  if (!isSceneObject(scene)) {
    throw new TypeError('createHistory needs a scene object');
  }
  return { past: [], present: scene, future: [] };
}

// Records a new scene. The current scene moves to the end of past, the new scene becomes present
// and future is cleared, so an undone branch can no longer be redone. Returns the same history
// when the scene is the current one (nothing changed) or is not a scene object.
export function commit(history, scene) {
  if (!isSceneObject(scene) || scene === history.present) {
    return history;
  }
  const past = [...history.past, history.present];
  return {
    past: past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past,
    present: scene,
    future: [],
  };
}

// Goes back one scene. Returns the same history when there is nothing to undo.
export function undo(history) {
  if (!canUndo(history)) {
    return history;
  }
  return {
    past: history.past.slice(0, -1),
    present: history.past[history.past.length - 1],
    future: [history.present, ...history.future],
  };
}

// Goes forward one undone scene. Returns the same history when there is nothing to redo.
export function redo(history) {
  if (!canRedo(history)) {
    return history;
  }
  return {
    past: [...history.past, history.present],
    present: history.future[0],
    future: history.future.slice(1),
  };
}

// Whether undo would change anything (the undo button, Task 6.15).
export function canUndo(history) {
  return history.past.length > 0;
}

// Whether redo would change anything (the redo button, Task 6.15).
export function canRedo(history) {
  return history.future.length > 0;
}
