import { useLayoutEffect, useRef, useState } from 'react';
import {
  canRedo as historyCanRedo,
  canUndo as historyCanUndo,
  commit,
  createHistory,
  redo as historyRedo,
  undo as historyUndo,
} from './state/history.js';
import { sceneReducer } from './state/sceneReducer.js';

// The canvas editor's state hook (Task 6.7): connects the scene reducer (6.5), the undo/redo
// history (6.6) and the tool settings to React.
//
// useCanvasEditor({ scene, onChange }) is controlled like CanvasEditor:
// - The history starts from `scene`. Every change made through the hook (dispatch, undo, redo)
//   goes into the history, and onChange is called once with the new scene. Nothing that leaves the
//   scene as it was calls onChange.
// - When the parent passes back a scene the hook produced (an "echo" of onChange), nothing resets.
//   When the parent passes a different scene that the history does not hold (for example after
//   loading another panel), the hook starts a fresh history from it. An invalid replacement is
//   ignored; an invalid first scene throws, like createHistory. Keep the scene in state (or pass the
//   one from onChange back): a new scene object built on every render would reset on every render.
// - The active layer, the tool and the brush settings are editor-only: they are never stored in
//   the scene or the history (docs/data-model.md: temporary editor state is never saved).
//
// Layer and shape changes use the Task 6.5 action helpers, for example
// editor.dispatch(addLayer()) or editor.dispatch(addShape(editor.activeLayerId, stroke)).

// The tools: the brush (6.9), the eraser (6.11) and the hand (6.17), which moves the view.
export const EDITOR_TOOLS = Object.freeze(['brush', 'eraser', 'hand']);

// Brush size limits in pixels (the 6.10 slider).
export const MIN_BRUSH_SIZE = 1;
export const MAX_BRUSH_SIZE = 100;

// Starting tool settings: a 4 px, fully opaque #111111 brush, as in the data-model stroke example.
export const DEFAULT_TOOL_SETTINGS = Object.freeze({
  tool: 'brush',
  brushSize: 4,
  brushOpacity: 1,
  brushColor: '#111111',
});

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

// Whether the history still holds this exact scene object (present, past or future).
function holdsScene(history, scene) {
  return (
    history.present === scene || history.past.includes(scene) || history.future.includes(scene)
  );
}

function hasLayer(scene, layerId) {
  return scene.layers.some((layer) => layer.id === layerId);
}

// The top layer is the last one (layers[0] is the bottom).
function topLayerId(scene) {
  return scene.layers.length > 0 ? scene.layers[scene.layers.length - 1].id : null;
}

export default function useCanvasEditor({ scene, onChange }) {
  // The history and the last scene the parent passed in, kept together so a new scene from the
  // parent can be compared with what the hook already holds.
  const [state, setState] = useState(() => ({ history: createHistory(scene), sceneProp: scene }));
  const [requestedLayerId, setRequestedLayerId] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_TOOL_SETTINGS);

  let { history } = state;
  if (scene !== state.sceneProp) {
    // The parent passed a different scene. An echo of a scene the history holds changes nothing;
    // any other valid scene replaces the drawing and starts a fresh history.
    let nextHistory = history;
    if (!holdsScene(history, scene)) {
      try {
        nextHistory = createHistory(scene);
      } catch {
        nextHistory = history;
      }
    }
    history = nextHistory;
    setState({ history: nextHistory, sceneProp: scene });
  }

  // The latest history, for actions that run in event handlers (two actions in one handler must
  // build on each other). It is updated after each render and by every action.
  const historyRef = useRef(history);
  useLayoutEffect(() => {
    historyRef.current = history;
  });

  // Moves to a new history. Calls onChange once when the scene itself changed.
  function apply(nextHistory) {
    const current = historyRef.current;
    if (nextHistory === current) {
      return;
    }
    historyRef.current = nextHistory;
    setState((previous) => ({ ...previous, history: nextHistory }));
    if (nextHistory.present !== current.present && onChange) {
      onChange(nextHistory.present);
    }
  }

  const present = history.present;
  const activeLayerId =
    requestedLayerId !== null && hasLayer(present, requestedLayerId)
      ? requestedLayerId
      : topLayerId(present);

  return {
    scene: present,

    // Runs a scene action (Task 6.5) and records the result as one undo step.
    dispatch(action) {
      const current = historyRef.current;
      apply(commit(current, sceneReducer(current.present, action)));
    },
    undo() {
      apply(historyUndo(historyRef.current));
    },
    redo() {
      apply(historyRedo(historyRef.current));
    },
    canUndo: historyCanUndo(history),
    canRedo: historyCanRedo(history),

    // The layer new strokes go on. Falls back to the top layer when the chosen one is gone.
    activeLayerId,
    setActiveLayerId(layerId) {
      if (hasLayer(historyRef.current.present, layerId)) {
        setRequestedLayerId(layerId);
      }
    },

    // Tool settings. Invalid values are ignored; sizes and opacities are clamped.
    tool: settings.tool,
    brushSize: settings.brushSize,
    brushOpacity: settings.brushOpacity,
    brushColor: settings.brushColor,
    setTool(tool) {
      if (EDITOR_TOOLS.includes(tool)) {
        setSettings((previous) => (previous.tool === tool ? previous : { ...previous, tool }));
      }
    },
    setBrushSize(size) {
      if (isFiniteNumber(size)) {
        const brushSize = clamp(size, MIN_BRUSH_SIZE, MAX_BRUSH_SIZE);
        setSettings((previous) =>
          previous.brushSize === brushSize ? previous : { ...previous, brushSize },
        );
      }
    },
    setBrushOpacity(opacity) {
      if (isFiniteNumber(opacity)) {
        const brushOpacity = clamp(opacity, 0, 1);
        setSettings((previous) =>
          previous.brushOpacity === brushOpacity ? previous : { ...previous, brushOpacity },
        );
      }
    },
    setBrushColor(color) {
      if (typeof color === 'string' && COLOR_PATTERN.test(color)) {
        setSettings((previous) =>
          previous.brushColor === color ? previous : { ...previous, brushColor: color },
        );
      }
    },
  };
}
