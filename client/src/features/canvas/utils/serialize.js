import { createEmptyScene, SCENE_FORMAT_VERSION } from './scene.js';

// Scene serialization (Task 6.19): turns the editor's scene into the data that is saved, and saved
// data back into a scene. The format is in docs/data-model.md, "Scene: the drawing inside a panel".
//
// Both functions work with plain objects, not JSON text, because the save request and the recovery
// drafts take the scene as an object. They return a new scene and never change the one they are given.
//
// Both throw an Error when a scene doesn't follow the format or holds a shape they don't know. Skipping
// the problem would lose artwork without telling anyone, and the next save would make the loss permanent.

// The fields that are saved, each with the check its value must pass. Any other field, such as
// temporary editor state, is left out.
const LAYER_FIELDS = {
  id: isFilledText,
  name: isText,
  visible: isBoolean,
  locked: isBoolean,
  opacity: isOpacity,
};
const STROKE_FIELDS = {
  id: isFilledText,
  tool: (value) => value === 'brush' || value === 'eraser',
  color: (value) => isText(value) && /^#[0-9a-f]{6}$/i.test(value),
  // The brush size limits. The editor's own constants are in a React file, which this file avoids.
  size: (value) => isNumberBetween(value, 1, 100),
  opacity: isOpacity,
};
const IMAGE_FIELDS = {
  id: isFilledText,
  referenceId: isFilledText,
  url: isFilledText,
  opacity: isOpacity,
};

// The scene as it is saved: only the fields of the format, with positions in whole pixels.
export function toJSON(scene) {
  checkScene(scene);
  return copyScene(scene);
}

// The scene to edit, from saved data. Missing layer values get the format's defaults.
export function fromJSON(json) {
  checkScene(json);
  if (json.layers.length === 0) {
    // The editor always needs a layer to draw on.
    return createEmptyScene({ width: json.width, height: json.height });
  }
  return copyScene({ ...json, layers: json.layers.map(fillLayerDefaults) });
}

function checkScene(scene) {
  if (!isObject(scene)) {
    throw new Error('The scene is not an object');
  }
  // A later format version will need its older scenes upgraded here (for example Task 6.25).
  if (scene.formatVersion !== SCENE_FORMAT_VERSION) {
    throw new Error(`Unsupported scene format version: ${scene.formatVersion}`);
  }
  if (!isSize(scene.width) || !isSize(scene.height)) {
    throw new Error('The scene has no valid width and height');
  }
  if (!Array.isArray(scene.layers) || !scene.layers.every(isObject)) {
    throw new Error('The scene has no valid list of layers');
  }
}

function fillLayerDefaults(layer, index) {
  return {
    id: layer.id ?? crypto.randomUUID(),
    name: layer.name ?? `Layer ${index + 1}`,
    visible: layer.visible ?? true,
    locked: layer.locked ?? false,
    opacity: layer.opacity ?? 1,
    shapes: layer.shapes ?? [],
  };
}

function copyScene({ formatVersion, width, height, layers }) {
  const layerIds = new Set(layers.map((layer) => layer.id));
  if (layerIds.size !== layers.length) {
    throw new Error('Two layers have the same id');
  }
  return { formatVersion, width, height, layers: layers.map(copyLayer) };
}

function copyLayer(layer) {
  if (!Array.isArray(layer.shapes)) {
    throw new Error('A layer has no valid list of shapes');
  }
  return { ...copyFields('layer', layer, LAYER_FIELDS), shapes: layer.shapes.map(copyShape) };
}

function copyShape(shape) {
  const type = shape?.type;
  switch (type) {
    case 'stroke':
      return {
        type,
        ...copyFields(type, shape, STROKE_FIELDS),
        points: roundPoints(shape.points),
      };
    case 'image':
      return {
        type,
        ...copyFields(type, shape, IMAGE_FIELDS),
        x: roundPixel(shape.x),
        y: roundPixel(shape.y),
        w: roundImageSize(shape.w),
        h: roundImageSize(shape.h),
      };
    case 'bubble':
    case 'text':
      // Task 7.7 defines their other fields. Until then everything in them is kept as it is.
      copyFields(type, shape, { id: isFilledText });
      return structuredClone(shape);
    default:
      throw new Error(`Unknown shape type: ${type}`);
  }
}

// A copy with only the given fields. Throws when a field is missing or its value fails its check.
function copyFields(owner, object, fields) {
  const copy = {};
  for (const [field, isValid] of Object.entries(fields)) {
    if (!isValid(object[field])) {
      throw new Error(`Invalid ${owner} ${field}: ${object[field]}`);
    }
    copy[field] = object[field];
  }
  return copy;
}

// Points are a flat list [x1, y1, x2, y2, ...], so there is always an even number of them.
function roundPoints(points) {
  if (!Array.isArray(points) || points.length < 2 || points.length % 2 !== 0) {
    throw new Error('A stroke has no valid list of points');
  }
  return points.map(roundPixel);
}

function roundPixel(value) {
  if (!Number.isFinite(value)) {
    throw new Error(`Not a valid position or size: ${value}`);
  }
  // Rounding -0.3 gives -0, which JSON text can't store. Adding 0 turns it into a normal 0.
  return Math.round(value) + 0;
}

function roundImageSize(value) {
  if (!isSize(value)) {
    throw new Error(`Not a valid position or size: ${value}`);
  }
  // At least 1, so that a very small image is not saved with size 0, which could not be loaded again.
  return Math.max(1, roundPixel(value));
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isText(value) {
  return typeof value === 'string';
}

function isFilledText(value) {
  return isText(value) && value.trim() !== '';
}

function isBoolean(value) {
  return typeof value === 'boolean';
}

function isNumberBetween(value, min, max) {
  return Number.isFinite(value) && value >= min && value <= max;
}

function isOpacity(value) {
  return isNumberBetween(value, 0, 1);
}

function isSize(value) {
  return Number.isFinite(value) && value > 0;
}
