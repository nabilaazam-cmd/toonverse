import { describe, expect, it } from 'vitest';
import { addShape, SHAPE_TYPES, sceneReducer } from '../state/sceneReducer.js';
import { addStrokePoint, finishStroke, startBrushStroke } from '../tools/brush.js';
import { MAX_BRUSH_SIZE, MIN_BRUSH_SIZE } from '../useCanvasEditor.js';
import { createEmptyScene } from './scene.js';
import { fromJSON, toJSON } from './serialize.js';

// Task 6.19: saving a scene and loading it again gives the same drawing, and nothing is lost silently.

// Freezes an object and everything inside it, so any attempt to change it throws.
function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

const STROKE = {
  type: 'stroke',
  id: 'stroke-1',
  tool: 'brush',
  color: '#111111',
  size: 4.5,
  opacity: 0.35,
  points: [120, 340, 126, 338, 133, 335],
};
const ERASER_STROKE = { ...STROKE, id: 'stroke-2', tool: 'eraser', color: '#000000', size: 20 };
const TAP = { ...STROKE, id: 'stroke-3', points: [50, 60, 50, 60] };
const IMAGE = {
  type: 'image',
  id: 'image-1',
  referenceId: '6650f1c2a9b3e4d5f6a7b8c9',
  url: 'https://res.cloudinary.com/demo/image/upload/v1/toonverse/reference-1.jpg',
  x: 0,
  y: 10,
  w: 800,
  h: 600,
  opacity: 0.5,
};
const BUBBLE = {
  type: 'bubble',
  id: 'bubble-1',
  variant: 'oval',
  x: 10.25,
  y: 20.75,
  w: 200,
  h: 100,
  tail: { x: 50.5, y: 150 },
  fill: '#ffffff',
  stroke: '#111111',
  text: { content: 'Hello!', font: 'Bangers', size: 24, align: 'center', color: '#111111' },
};
const TEXT = { type: 'text', id: 'text-1', x: 5.5, y: 6, width: 300, content: 'سلام\nBOOM' };

function makeLayer(id, changes = {}) {
  return { id, name: id, visible: true, locked: false, opacity: 1, shapes: [], ...changes };
}

function makeScene(layers) {
  return deepFreeze({ formatVersion: 1, width: 800, height: 1200, layers });
}

function sceneWithShapes(...shapes) {
  return makeScene([makeLayer('layer-1', { shapes })]);
}

// Every kind of shape and layer setting. The stroke and image positions are already whole pixels;
// the bubble and text also have fractions, which are kept as they are until Task 7.7.
const FULL_SCENE = makeScene([
  makeLayer('bottom', { shapes: [STROKE, ERASER_STROKE, TAP] }),
  makeLayer('hidden', { visible: false, opacity: 0, shapes: [IMAGE] }),
  makeLayer('locked', { locked: true, opacity: 0.5, shapes: [BUBBLE, TEXT] }),
  makeLayer('empty'),
]);

describe('saving and loading', () => {
  it('gives back the original scene', () => {
    expect(fromJSON(toJSON(FULL_SCENE))).toStrictEqual(FULL_SCENE);
  });

  it('gives back the original scene after being stored as JSON text', () => {
    const text = JSON.stringify(toJSON(FULL_SCENE));
    expect(fromJSON(JSON.parse(text))).toStrictEqual(FULL_SCENE);
  });

  it('gives back a new panel’s empty scene', () => {
    const scene = createEmptyScene({ height: 2400 });
    expect(fromJSON(toJSON(scene))).toStrictEqual(scene);
  });

  it('rounds a stroke drawn with the brush once, and changes nothing after that', () => {
    const start = startBrushStroke({ x: 10.4, y: 20.6 }, { color: '#1e88e5', size: 7, opacity: 1 });
    const stroke = finishStroke(addStrokePoint(start, { x: 11.5, y: 21.2 }));
    const empty = createEmptyScene();
    const scene = sceneReducer(empty, addShape(empty.layers[0].id, stroke));

    const loaded = fromJSON(toJSON(scene));

    expect(loaded.layers[0].shapes).toStrictEqual([{ ...stroke, points: [10, 21, 12, 21] }]);
    expect(fromJSON(toJSON(loaded))).toStrictEqual(loaded);
  });

  it('returns copies, so changing the result does not change the original', () => {
    for (const copy of [toJSON(FULL_SCENE), fromJSON(FULL_SCENE)]) {
      copy.layers[0].shapes[0].points.push(1, 2);
      copy.layers[2].shapes[0].tail.x = 999;
    }
    expect(FULL_SCENE.layers[0].shapes[0].points).toHaveLength(6);
    expect(FULL_SCENE.layers[2].shapes[0].tail.x).toBe(50.5);
  });

  it('supports every shape type the scene reducer accepts', () => {
    const shapes = { stroke: STROKE, image: IMAGE, bubble: BUBBLE, text: TEXT };
    for (const type of SHAPE_TYPES) {
      const scene = sceneWithShapes(shapes[type]);
      expect(fromJSON(toJSON(scene))).toStrictEqual(scene);
    }
  });
});

describe('toJSON', () => {
  it('rounds stroke points, but not the brush size or opacity', () => {
    const scene = sceneWithShapes({ ...STROKE, points: [1.4, 1.5, -20.6, 1300.2] });
    expect(toJSON(scene).layers[0].shapes[0]).toStrictEqual({
      ...STROKE,
      points: [1, 2, -21, 1300],
    });
  });

  it('never saves -0, which JSON text can’t store', () => {
    const scene = sceneWithShapes({ ...STROKE, points: [-0.3, -0, 5, 5] });
    expect(toJSON(scene).layers[0].shapes[0].points).toStrictEqual([0, 0, 5, 5]);
  });

  it('keeps both points of a tap', () => {
    const scene = sceneWithShapes({ ...TAP, points: [50.2, 60.7, 50.2, 60.7] });
    expect(toJSON(scene).layers[0].shapes[0].points).toStrictEqual([50, 61, 50, 61]);
  });

  it('rounds an image’s position and size', () => {
    const scene = sceneWithShapes({ ...IMAGE, x: 1.2, y: 2.8, w: 99.5, h: 50.4 });
    expect(toJSON(scene).layers[0].shapes[0]).toStrictEqual({
      ...IMAGE,
      x: 1,
      y: 3,
      w: 100,
      h: 50,
    });
  });

  it('keeps a very small image at least 1 pixel big, so it can be loaded again', () => {
    const saved = toJSON(sceneWithShapes({ ...IMAGE, w: 0.3, h: 0.4 }));
    expect(saved.layers[0].shapes[0]).toStrictEqual({ ...IMAGE, w: 1, h: 1 });
    expect(fromJSON(saved)).toStrictEqual(saved);
  });

  it('accepts the smallest and largest brush size of the editor', () => {
    const scene = sceneWithShapes(
      { ...STROKE, size: MIN_BRUSH_SIZE },
      { ...ERASER_STROKE, size: MAX_BRUSH_SIZE },
    );
    expect(toJSON(scene)).toStrictEqual(scene);
  });

  it('removes temporary fields from the scene, layers, strokes and images', () => {
    const scene = deepFreeze({
      ...makeScene([
        makeLayer('layer-1', {
          isActive: true,
          shapes: [
            { ...STROKE, isDraft: true },
            { ...IMAGE, isSelected: true },
          ],
        }),
      ]),
      activeLayerId: 'layer-1',
      tool: 'eraser',
      zoom: 2,
      pan: { x: 5, y: 5 },
    });
    expect(toJSON(scene)).toStrictEqual(sceneWithShapes(STROKE, IMAGE));
  });
});

describe('fromJSON', () => {
  it('fills in missing layer values', () => {
    const { layers } = fromJSON(makeScene([{ shapes: [STROKE] }, {}]));

    expect(layers).toStrictEqual([
      makeLayer(layers[0].id, { name: 'Layer 1', shapes: [STROKE] }),
      makeLayer(layers[1].id, { name: 'Layer 2' }),
    ]);
    expect(layers[0].id).toEqual(expect.any(String));
    expect(layers[0].id).not.toBe(layers[1].id);
  });

  it('treats layer values that are null as missing', () => {
    const empty = {
      id: null,
      name: null,
      visible: null,
      locked: null,
      opacity: null,
      shapes: null,
    };
    const { layers } = fromJSON(makeScene([empty]));

    expect(layers).toStrictEqual([makeLayer(layers[0].id, { name: 'Layer 1' })]);
    expect(layers[0].id).toEqual(expect.any(String));
  });

  it('rounds fractions in saved strokes and images', () => {
    const scene = sceneWithShapes(
      { ...STROKE, points: [1.4, 1.5, -0.3, 20.6] },
      { ...IMAGE, x: 1.2, y: 2.8, w: 99.5, h: 50.4 },
    );
    expect(fromJSON(scene).layers[0].shapes).toStrictEqual([
      { ...STROKE, points: [1, 2, 0, 21] },
      { ...IMAGE, x: 1, y: 3, w: 100, h: 50 },
    ]);
  });

  it('removes fields that are not in the format', () => {
    const scene = deepFreeze({
      ...makeScene([
        makeLayer('layer-1', {
          isActive: true,
          shapes: [
            { ...STROKE, isDraft: true },
            { ...IMAGE, isSelected: true },
          ],
        }),
      ]),
      zoom: 2,
    });
    expect(fromJSON(scene)).toStrictEqual(sceneWithShapes(STROKE, IMAGE));
  });

  it('gives a scene without layers one empty layer and keeps its size', () => {
    const scene = fromJSON({ formatVersion: 1, width: 800, height: 400, layers: [] });
    expect(scene).toStrictEqual({
      formatVersion: 1,
      width: 800,
      height: 400,
      layers: [makeLayer(scene.layers[0].id, { name: 'Layer 1' })],
    });
  });
});

describe.each([
  ['toJSON', toJSON],
  ['fromJSON', fromJSON],
])('%s refuses', (_name, convert) => {
  // Each value is in its own list, because it.each would spread a bare list into arguments.
  it.each([[undefined], [null], ['text'], [5], [[]]])(
    'a scene that is not an object: %j',
    (scene) => {
      expect(() => convert(scene)).toThrow('The scene is not an object');
    },
  );

  it.each([undefined, null, 0, 2, '1'])('format version %j', (formatVersion) => {
    expect(() => convert({ ...FULL_SCENE, formatVersion })).toThrow(
      `Unsupported scene format version: ${formatVersion}`,
    );
  });

  it.each([{ width: undefined }, { height: 0 }, { height: NaN }, { width: '800' }])(
    'a wrong size: %o',
    (size) => {
      expect(() => convert({ ...FULL_SCENE, ...size })).toThrow('no valid width and height');
    },
  );

  it.each([[undefined], [null], [{}], [[null]], [['layer']]])('layers that are %j', (layers) => {
    expect(() => convert({ ...FULL_SCENE, layers })).toThrow('no valid list of layers');
  });

  it('shapes that are not a list', () => {
    expect(() => convert(makeScene([makeLayer('a', { shapes: {} })]))).toThrow(
      'no valid list of shapes',
    );
  });

  it.each([
    ['id', ''],
    ['id', 5],
    ['name', 5],
    ['visible', 'yes'],
    ['locked', 1],
    ['opacity', -0.1],
    ['opacity', 9],
    ['opacity', NaN],
    ['opacity', '1'],
  ])('the layer %s %j', (field, value) => {
    expect(() => convert(makeScene([makeLayer('a', { [field]: value })]))).toThrow(
      `Invalid layer ${field}: ${value}`,
    );
  });

  it('two layers with the same id', () => {
    expect(() => convert(makeScene([makeLayer('a'), makeLayer('a')]))).toThrow(
      'Two layers have the same id',
    );
  });

  it.each([
    ['id', undefined],
    ['id', ' '],
    ['tool', undefined],
    ['tool', 'laser'],
    ['color', undefined],
    ['color', 'red'],
    ['color', '#fff'],
    ['size', undefined],
    ['size', -5],
    ['size', 0],
    ['size', 101],
    ['size', NaN],
    ['opacity', undefined],
    ['opacity', null],
    ['opacity', -1],
    ['opacity', 1.5],
  ])('the stroke %s %j', (field, value) => {
    expect(() => convert(sceneWithShapes({ ...STROKE, [field]: value }))).toThrow(
      `Invalid stroke ${field}: ${value}`,
    );
  });

  it.each([
    ['id', undefined],
    ['referenceId', undefined],
    ['referenceId', ''],
    ['url', undefined],
    ['url', 5],
    ['opacity', undefined],
    ['opacity', 2],
  ])('the image %s %j', (field, value) => {
    expect(() => convert(sceneWithShapes({ ...IMAGE, [field]: value }))).toThrow(
      `Invalid image ${field}: ${value}`,
    );
  });

  it.each([
    ['x', undefined],
    ['y', NaN],
    ['w', 0],
    ['h', -5],
  ])('the image position or size %s %j', (field, value) => {
    expect(() => convert(sceneWithShapes({ ...IMAGE, [field]: value }))).toThrow(
      'Not a valid position or size',
    );
  });

  it.each([BUBBLE, TEXT])('a $type without an id', (shape) => {
    expect(() => convert(sceneWithShapes({ ...shape, id: undefined }))).toThrow(
      `Invalid ${shape.type} id: undefined`,
    );
  });

  it.each([{ type: 'star', id: 'star-1' }, { id: 'no-type' }, null, 'stroke'])(
    'the unknown shape %j',
    (shape) => {
      expect(() => convert(sceneWithShapes(STROKE, shape))).toThrow('Unknown shape type');
    },
  );

  it.each([[undefined], ['points'], [[]], [[1, 2, 3]]])('stroke points that are %j', (points) => {
    expect(() => convert(sceneWithShapes({ ...STROKE, points }))).toThrow(
      'no valid list of points',
    );
  });

  it.each([NaN, Infinity, null, '5'])('the position %s', (value) => {
    expect(() => convert(sceneWithShapes({ ...STROKE, points: [1, value] }))).toThrow(
      'Not a valid position or size',
    );
    expect(() => convert(sceneWithShapes({ ...IMAGE, w: value }))).toThrow(
      'Not a valid position or size',
    );
  });
});
