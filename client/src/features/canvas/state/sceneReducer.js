// The scene reducer (Task 6.5): pure functions that change a scene, independent of React.
//
// A scene is the drawing inside one panel, in the Toonverse scene format (docs/data-model.md,
// "Scene: the drawing inside a panel", Task 6.3). layers[0] is the bottom layer and the last
// layer is the top one.
//
// sceneReducer(scene, action) returns the changed scene and never changes the scene it was given.
// Layers that an action does not touch are kept as the same objects, so keeping many past scenes
// for undo (Task 6.6) stays cheap. When an action cannot apply (an unknown action, a layer id that
// is not in the scene, or an invalid value), the same scene object comes back unchanged, so a bad
// input never breaks drawing and callers can tell that nothing happened.
//
// The action helpers below (addLayer, removeLayer, ...) build the actions, for example
// sceneReducer(scene, addShape(layerId, shape)). The useCanvasEditor hook (Task 6.7) dispatches
// them and records each result in the undo/redo history (Task 6.6).
//
// Not handled here: the layer limit (Task 6.14), asking before deleting a layer that has shapes
// (the layers panel, Task 6.13), and ignoring drawing on locked or hidden layers (the drawing
// tools, Task 6.9).

export const SCENE_ACTION_TYPES = Object.freeze({
  ADD_LAYER: 'addLayer',
  REMOVE_LAYER: 'removeLayer',
  RENAME_LAYER: 'renameLayer',
  MOVE_LAYER: 'moveLayer',
  SET_LAYER_VISIBILITY: 'setLayerVisibility',
  SET_LAYER_LOCK: 'setLayerLock',
  SET_LAYER_OPACITY: 'setLayerOpacity',
  ADD_SHAPE: 'addShape',
});

// The shape types the scene format allows (bubble and text fields are defined by Task 7.7).
export const SHAPE_TYPES = Object.freeze(['stroke', 'image', 'bubble', 'text']);

// Action helpers. Each one only builds an action object; sceneReducer does the work.

// Adds a new layer on top. In the app the id is made with crypto.randomUUID(); tests may pass
// an id (and a name) to get predictable results.
export function addLayer({ id, name } = {}) {
  return { type: SCENE_ACTION_TYPES.ADD_LAYER, id, name };
}

export function removeLayer(layerId) {
  return { type: SCENE_ACTION_TYPES.REMOVE_LAYER, layerId };
}

export function renameLayer(layerId, name) {
  return { type: SCENE_ACTION_TYPES.RENAME_LAYER, layerId, name };
}

// direction is 'up' (one step towards the top) or 'down' (one step towards the bottom).
export function moveLayer(layerId, direction) {
  return { type: SCENE_ACTION_TYPES.MOVE_LAYER, layerId, direction };
}

export function setLayerVisibility(layerId, visible) {
  return { type: SCENE_ACTION_TYPES.SET_LAYER_VISIBILITY, layerId, visible };
}

export function setLayerLock(layerId, locked) {
  return { type: SCENE_ACTION_TYPES.SET_LAYER_LOCK, layerId, locked };
}

export function setLayerOpacity(layerId, opacity) {
  return { type: SCENE_ACTION_TYPES.SET_LAYER_OPACITY, layerId, opacity };
}

export function addShape(layerId, shape) {
  return { type: SCENE_ACTION_TYPES.ADD_SHAPE, layerId, shape };
}

// The reducer.
export function sceneReducer(scene, action) {
  if (!scene || !Array.isArray(scene.layers) || !action) {
    return scene;
  }

  switch (action.type) {
    case SCENE_ACTION_TYPES.ADD_LAYER:
      return addLayerToScene(scene, action);
    case SCENE_ACTION_TYPES.REMOVE_LAYER:
      return removeLayerFromScene(scene, action.layerId);
    case SCENE_ACTION_TYPES.RENAME_LAYER:
      return renameLayerInScene(scene, action.layerId, action.name);
    case SCENE_ACTION_TYPES.MOVE_LAYER:
      return moveLayerInScene(scene, action.layerId, action.direction);
    case SCENE_ACTION_TYPES.SET_LAYER_VISIBILITY:
      return setBooleanField(scene, action.layerId, 'visible', action.visible);
    case SCENE_ACTION_TYPES.SET_LAYER_LOCK:
      return setBooleanField(scene, action.layerId, 'locked', action.locked);
    case SCENE_ACTION_TYPES.SET_LAYER_OPACITY:
      return setLayerOpacityInScene(scene, action.layerId, action.opacity);
    case SCENE_ACTION_TYPES.ADD_SHAPE:
      return addShapeToLayer(scene, action.layerId, action.shape);
    default:
      return scene;
  }
}

function findLayerIndex(scene, layerId) {
  return scene.layers.findIndex((layer) => layer.id === layerId);
}

// A copy of the scene where only the layer at index is replaced by changes applied to it.
function updateLayerAt(scene, index, changes) {
  const layers = scene.layers.slice();
  layers[index] = { ...scene.layers[index], ...changes };
  return { ...scene, layers };
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

// "Layer N", where N is one more than the highest number in the scene's "Layer N" names.
function nextLayerName(scene) {
  let highest = 0;
  for (const layer of scene.layers) {
    const match = /^Layer (\d+)$/.exec(layer.name ?? '');
    if (match) {
      highest = Math.max(highest, Number(match[1]));
    }
  }
  return `Layer ${highest + 1}`;
}

function addLayerToScene(scene, { id, name }) {
  if (id !== undefined && (!isNonEmptyString(id) || findLayerIndex(scene, id) !== -1)) {
    return scene;
  }

  const layer = {
    id: id ?? crypto.randomUUID(),
    name: isNonEmptyString(name) ? name.trim() : nextLayerName(scene),
    visible: true,
    locked: false,
    opacity: 1,
    shapes: [],
  };
  return { ...scene, layers: [...scene.layers, layer] };
}

function removeLayerFromScene(scene, layerId) {
  const index = findLayerIndex(scene, layerId);
  // A scene always keeps at least one layer.
  if (index === -1 || scene.layers.length <= 1) {
    return scene;
  }
  return { ...scene, layers: scene.layers.filter((layer) => layer.id !== layerId) };
}

function renameLayerInScene(scene, layerId, name) {
  const index = findLayerIndex(scene, layerId);
  if (index === -1 || !isNonEmptyString(name)) {
    return scene;
  }
  const trimmed = name.trim();
  if (scene.layers[index].name === trimmed) {
    return scene;
  }
  return updateLayerAt(scene, index, { name: trimmed });
}

function moveLayerInScene(scene, layerId, direction) {
  const index = findLayerIndex(scene, layerId);
  const step = direction === 'up' ? 1 : direction === 'down' ? -1 : 0;
  const target = index + step;
  if (index === -1 || step === 0 || target < 0 || target >= scene.layers.length) {
    return scene;
  }
  const layers = scene.layers.slice();
  [layers[index], layers[target]] = [layers[target], layers[index]];
  return { ...scene, layers };
}

function setBooleanField(scene, layerId, field, value) {
  const index = findLayerIndex(scene, layerId);
  if (index === -1 || typeof value !== 'boolean' || scene.layers[index][field] === value) {
    return scene;
  }
  return updateLayerAt(scene, index, { [field]: value });
}

function setLayerOpacityInScene(scene, layerId, opacity) {
  const index = findLayerIndex(scene, layerId);
  // Only finite numbers are accepted (not NaN or Infinity); they are kept within 0 to 1.
  if (index === -1 || typeof opacity !== 'number' || !Number.isFinite(opacity)) {
    return scene;
  }
  const clamped = Math.min(Math.max(opacity, 0), 1);
  if (scene.layers[index].opacity === clamped) {
    return scene;
  }
  return updateLayerAt(scene, index, { opacity: clamped });
}

function isValidShape(shape) {
  return (
    shape !== null &&
    typeof shape === 'object' &&
    !Array.isArray(shape) &&
    SHAPE_TYPES.includes(shape.type) &&
    isNonEmptyString(shape.id)
  );
}

// The new shape goes on top of the layer's other shapes (the last one is drawn last).
function addShapeToLayer(scene, layerId, shape) {
  const index = findLayerIndex(scene, layerId);
  if (index === -1 || !isValidShape(shape)) {
    return scene;
  }
  return updateLayerAt(scene, index, { shapes: [...scene.layers[index].shapes, shape] });
}
