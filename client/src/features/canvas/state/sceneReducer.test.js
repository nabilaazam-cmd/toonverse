import { describe, expect, it } from 'vitest';
import {
  addLayer,
  addShape,
  moveLayer,
  removeLayer,
  renameLayer,
  SCENE_ACTION_TYPES,
  sceneReducer,
  setLayerLock,
  setLayerOpacity,
  setLayerVisibility,
} from './sceneReducer.js';

// Task 6.5: every scene action, its edge cases, and that the given scene is never changed.

// Freezes an object and everything inside it, so any attempt to change the scene throws.
function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

function makeLayer(id, name, shapes = []) {
  return { id, name, visible: true, locked: false, opacity: 1, shapes };
}

const STROKE = {
  type: 'stroke',
  id: 'stroke-1',
  tool: 'brush',
  color: '#111111',
  size: 4,
  opacity: 1,
  points: [120, 340, 126, 338],
};

// A frozen scene in the 6.3 format: three layers, bottom to top.
function makeScene() {
  return deepFreeze({
    formatVersion: 1,
    width: 800,
    height: 1200,
    layers: [
      makeLayer('layer-a', 'Layer 1', [STROKE]),
      makeLayer('layer-b', 'Layer 2'),
      makeLayer('layer-c', 'Layer 3'),
    ],
  });
}

const ids = (scene) => scene.layers.map((layer) => layer.id);

describe('sceneReducer', () => {
  it('returns the same scene for an unknown or missing action', () => {
    const scene = makeScene();

    expect(sceneReducer(scene, { type: 'doSomethingElse' })).toBe(scene);
    expect(sceneReducer(scene, {})).toBe(scene);
    expect(sceneReducer(scene, undefined)).toBe(scene);
  });

  it('returns what it was given when there is no scene with layers', () => {
    expect(sceneReducer(undefined, addLayer())).toBeUndefined();
    const notAScene = { width: 800 };
    expect(sceneReducer(notAScene, addLayer())).toBe(notAScene);
  });

  it('uses the action names from the task', () => {
    expect(Object.values(SCENE_ACTION_TYPES)).toEqual([
      'addLayer',
      'removeLayer',
      'renameLayer',
      'moveLayer',
      'setLayerVisibility',
      'setLayerLock',
      'setLayerOpacity',
      'addShape',
    ]);
  });
});

describe('addLayer', () => {
  it('adds a visible, unlocked, empty layer on top', () => {
    const scene = makeScene();

    const next = sceneReducer(scene, addLayer({ id: 'layer-d' }));

    expect(next).not.toBe(scene);
    expect(ids(next)).toEqual(['layer-a', 'layer-b', 'layer-c', 'layer-d']);
    expect(next.layers[3]).toEqual({
      id: 'layer-d',
      name: 'Layer 4',
      visible: true,
      locked: false,
      opacity: 1,
      shapes: [],
    });
    // The other layers are the same objects, and the rest of the scene is kept.
    next.layers.slice(0, 3).forEach((layer, i) => expect(layer).toBe(scene.layers[i]));
    expect(next).toMatchObject({ formatVersion: 1, width: 800, height: 1200 });
  });

  it('makes a new UUID for the layer when no id is given', () => {
    const scene = makeScene();

    const first = sceneReducer(scene, addLayer());
    const second = sceneReducer(scene, addLayer());

    expect(first.layers[3].id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(first.layers[3].id).not.toBe(second.layers[3].id);
  });

  it('names the layer one more than the highest "Layer N" name', () => {
    const scene = deepFreeze({
      ...makeScene(),
      layers: [makeLayer('x', 'Sky'), makeLayer('y', 'Layer 7'), makeLayer('z', 'Layer 2')],
    });

    expect(sceneReducer(scene, addLayer({ id: 'new' })).layers[3].name).toBe('Layer 8');
  });

  it('uses a given name, trimmed', () => {
    const next = sceneReducer(makeScene(), addLayer({ id: 'new', name: '  Ink  ' }));

    expect(next.layers[3].name).toBe('Ink');
  });

  it('falls back to "Layer N" for an empty name', () => {
    const next = sceneReducer(makeScene(), addLayer({ id: 'new', name: '   ' }));

    expect(next.layers[3].name).toBe('Layer 4');
  });

  it('refuses an id that is already used or is not a non-empty string', () => {
    const scene = makeScene();

    expect(sceneReducer(scene, addLayer({ id: 'layer-b' }))).toBe(scene);
    expect(sceneReducer(scene, addLayer({ id: '' }))).toBe(scene);
    expect(sceneReducer(scene, addLayer({ id: 42 }))).toBe(scene);
  });
});

describe('removeLayer', () => {
  it('removes the layer and keeps the others as the same objects', () => {
    const scene = makeScene();

    const next = sceneReducer(scene, removeLayer('layer-b'));

    expect(ids(next)).toEqual(['layer-a', 'layer-c']);
    expect(next.layers[0]).toBe(scene.layers[0]);
    expect(next.layers[1]).toBe(scene.layers[2]);
  });

  it('removes a layer that has shapes (asking first is the layers panel’s job)', () => {
    expect(ids(sceneReducer(makeScene(), removeLayer('layer-a')))).toEqual(['layer-b', 'layer-c']);
  });

  it('never removes the last layer', () => {
    const scene = deepFreeze({ ...makeScene(), layers: [makeLayer('only', 'Layer 1')] });

    expect(sceneReducer(scene, removeLayer('only'))).toBe(scene);
  });

  it('returns the same scene for an unknown layer id', () => {
    const scene = makeScene();

    expect(sceneReducer(scene, removeLayer('missing'))).toBe(scene);
  });
});

describe('renameLayer', () => {
  it('renames the layer, trimmed, and keeps the others as the same objects', () => {
    const scene = makeScene();

    const next = sceneReducer(scene, renameLayer('layer-b', '  Background '));

    expect(next.layers[1]).toEqual({ ...scene.layers[1], name: 'Background' });
    expect(next.layers[0]).toBe(scene.layers[0]);
    expect(next.layers[2]).toBe(scene.layers[2]);
  });

  it('refuses an empty or non-text name', () => {
    const scene = makeScene();

    expect(sceneReducer(scene, renameLayer('layer-b', ''))).toBe(scene);
    expect(sceneReducer(scene, renameLayer('layer-b', '   '))).toBe(scene);
    expect(sceneReducer(scene, renameLayer('layer-b', undefined))).toBe(scene);
  });

  it('returns the same scene when the name does not change', () => {
    const scene = makeScene();

    expect(sceneReducer(scene, renameLayer('layer-b', ' Layer 2 '))).toBe(scene);
  });

  it('returns the same scene for an unknown layer id', () => {
    const scene = makeScene();

    expect(sceneReducer(scene, renameLayer('missing', 'Ink'))).toBe(scene);
  });
});

describe('moveLayer', () => {
  it('moves a layer one step up (towards the top)', () => {
    const scene = makeScene();

    const next = sceneReducer(scene, moveLayer('layer-a', 'up'));

    expect(ids(next)).toEqual(['layer-b', 'layer-a', 'layer-c']);
    expect(next.layers[1]).toBe(scene.layers[0]);
    expect(next.layers[2]).toBe(scene.layers[2]);
  });

  it('moves a layer one step down (towards the bottom)', () => {
    const next = sceneReducer(makeScene(), moveLayer('layer-c', 'down'));

    expect(ids(next)).toEqual(['layer-a', 'layer-c', 'layer-b']);
  });

  it('does nothing at the top or bottom', () => {
    const scene = makeScene();

    expect(sceneReducer(scene, moveLayer('layer-c', 'up'))).toBe(scene);
    expect(sceneReducer(scene, moveLayer('layer-a', 'down'))).toBe(scene);
  });

  it('returns the same scene for an unknown direction or layer id', () => {
    const scene = makeScene();

    expect(sceneReducer(scene, moveLayer('layer-b', 'sideways'))).toBe(scene);
    expect(sceneReducer(scene, moveLayer('layer-b', undefined))).toBe(scene);
    expect(sceneReducer(scene, moveLayer('missing', 'up'))).toBe(scene);
  });
});

describe('setLayerVisibility', () => {
  it('hides and shows a layer', () => {
    const scene = makeScene();

    const hidden = sceneReducer(scene, setLayerVisibility('layer-b', false));
    const shown = sceneReducer(hidden, setLayerVisibility('layer-b', true));

    expect(hidden.layers[1]).toEqual({ ...scene.layers[1], visible: false });
    expect(hidden.layers[0]).toBe(scene.layers[0]);
    expect(shown.layers[1].visible).toBe(true);
  });

  it('returns the same scene for no change, a non-boolean value or an unknown layer id', () => {
    const scene = makeScene();

    expect(sceneReducer(scene, setLayerVisibility('layer-b', true))).toBe(scene);
    expect(sceneReducer(scene, setLayerVisibility('layer-b', 'false'))).toBe(scene);
    expect(sceneReducer(scene, setLayerVisibility('missing', false))).toBe(scene);
  });
});

describe('setLayerLock', () => {
  it('locks and unlocks a layer', () => {
    const scene = makeScene();

    const locked = sceneReducer(scene, setLayerLock('layer-c', true));
    const unlocked = sceneReducer(locked, setLayerLock('layer-c', false));

    expect(locked.layers[2]).toEqual({ ...scene.layers[2], locked: true });
    expect(locked.layers[0]).toBe(scene.layers[0]);
    expect(unlocked.layers[2].locked).toBe(false);
  });

  it('returns the same scene for no change, a non-boolean value or an unknown layer id', () => {
    const scene = makeScene();

    expect(sceneReducer(scene, setLayerLock('layer-c', false))).toBe(scene);
    expect(sceneReducer(scene, setLayerLock('layer-c', 1))).toBe(scene);
    expect(sceneReducer(scene, setLayerLock('missing', true))).toBe(scene);
  });
});

describe('setLayerOpacity', () => {
  it('sets the opacity and keeps the other layers as the same objects', () => {
    const scene = makeScene();

    const next = sceneReducer(scene, setLayerOpacity('layer-b', 0.5));

    expect(next.layers[1]).toEqual({ ...scene.layers[1], opacity: 0.5 });
    expect(next.layers[0]).toBe(scene.layers[0]);
  });

  it('keeps finite values within 0 to 1', () => {
    const scene = makeScene();

    expect(sceneReducer(scene, setLayerOpacity('layer-b', -0.2)).layers[1].opacity).toBe(0);
    expect(sceneReducer(scene, setLayerOpacity('layer-b', 0)).layers[1].opacity).toBe(0);
    const half = sceneReducer(scene, setLayerOpacity('layer-b', 0.5));
    expect(sceneReducer(half, setLayerOpacity('layer-b', 3)).layers[1].opacity).toBe(1);
  });

  it('leaves the scene unchanged for non-numbers, NaN and infinite values', () => {
    const scene = makeScene();

    for (const value of ['0.5', null, undefined, NaN, Infinity, -Infinity]) {
      expect(sceneReducer(scene, setLayerOpacity('layer-b', value))).toBe(scene);
    }
  });

  it('returns the same scene for no change or an unknown layer id', () => {
    const scene = makeScene();

    expect(sceneReducer(scene, setLayerOpacity('layer-b', 1))).toBe(scene);
    expect(sceneReducer(scene, setLayerOpacity('layer-b', 5))).toBe(scene);
    expect(sceneReducer(scene, setLayerOpacity('missing', 0.5))).toBe(scene);
  });
});

describe('addShape', () => {
  const newStroke = { ...STROKE, id: 'stroke-2', points: [1, 2, 3, 4] };

  it('adds the shape on top of the layer’s shapes', () => {
    const scene = makeScene();

    const next = sceneReducer(scene, addShape('layer-a', newStroke));

    expect(next.layers[0].shapes).toEqual([STROKE, newStroke]);
    expect(next.layers[0].shapes[1]).toBe(newStroke);
    expect(next.layers[1]).toBe(scene.layers[1]);
    expect(next.layers[2]).toBe(scene.layers[2]);
  });

  it('accepts every shape type of the scene format', () => {
    for (const type of ['stroke', 'image', 'bubble', 'text']) {
      const next = sceneReducer(makeScene(), addShape('layer-b', { type, id: `${type}-1` }));
      expect(next.layers[1].shapes).toEqual([{ type, id: `${type}-1` }]);
    }
  });

  it('adds to locked and hidden layers too (the drawing tools ignore input there)', () => {
    const locked = sceneReducer(makeScene(), setLayerLock('layer-b', true));
    const hidden = sceneReducer(makeScene(), setLayerVisibility('layer-b', false));

    expect(sceneReducer(locked, addShape('layer-b', newStroke)).layers[1].shapes).toHaveLength(1);
    expect(sceneReducer(hidden, addShape('layer-b', newStroke)).layers[1].shapes).toHaveLength(1);
  });

  it('refuses a shape without a known type or a text id', () => {
    const scene = makeScene();
    const invalid = [
      null,
      undefined,
      'stroke',
      [STROKE],
      { ...newStroke, type: 'circle' },
      { ...newStroke, type: undefined },
      { ...newStroke, id: '' },
      { ...newStroke, id: 7 },
    ];

    for (const shape of invalid) {
      expect(sceneReducer(scene, addShape('layer-a', shape))).toBe(scene);
    }
  });

  it('returns the same scene for an unknown layer id', () => {
    const scene = makeScene();

    expect(sceneReducer(scene, addShape('missing', newStroke))).toBe(scene);
  });
});
