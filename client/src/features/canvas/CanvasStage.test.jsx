import Konva from 'konva';
import { fireEvent, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import CanvasStage from './CanvasStage.jsx';
import {
  addShape,
  moveLayer,
  sceneReducer,
  setLayerLock,
  setLayerVisibility,
} from './state/sceneReducer.js';

// Task 6.8: the stage draws the scene: one Konva layer per visible scene layer, and each stroke as
// a Line. jsdom cannot paint pixels, so these tests check the Konva layers and lines that are
// built, not the picture itself.
// Task 6.9: drawing with the brush, using simulated pointer events on Konva's drawing area.
// Task 6.11: the eraser, which draws through the same pointer events.
// Task 6.16: the panel's place in the viewing area, the wheel, and drawing at any zoom.
// Task 6.17: dragging the stage with the hand tool.
// Task 6.18: the stage's size and place on scaled displays, so that the ink is under the pointer.
// Task 6.20: only what changed is worked out and painted again.

// jsdom has no 2D canvas drawing, and Konva needs a canvas context. For these tests only, every
// canvas gets a stand-in context that accepts any setting and does nothing when drawn on.
// When Konva creates its first shape it fills a small test canvas with rgb(40, 40, 40) and reads
// it back, to detect browsers that add noise to canvas pixels; the stand-in returns those pixels.
function fakeImageData(x, y, width = 1, height = 1) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < data.length; index += 4) {
    data.set([40, 40, 40, 255], index);
  }
  return { data };
}

function fakeContext() {
  const values = { getImageData: fakeImageData };
  return new Proxy(values, {
    get: (target, key) => (key in target ? target[key] : () => {}),
    set: (target, key, value) => {
      target[key] = value;
      return true;
    },
  });
}

let getContextSpy;
beforeAll(() => {
  getContextSpy = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockImplementation(() => fakeContext());
});
afterAll(() => {
  getContextSpy.mockRestore();
});

// Freezes an object and everything inside it, so any attempt to change the scene throws.
function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

// The example scene from docs/data-model.md (Task 6.3), exactly as written there.
function exampleScene() {
  return deepFreeze({
    formatVersion: 1,
    width: 800,
    height: 1200,
    layers: [
      {
        id: '3f2b8c1e-6a4d-4e7f-9b2a-5c1d8e3f0a71',
        name: 'Layer 1',
        visible: true,
        locked: false,
        opacity: 1,
        shapes: [
          {
            type: 'stroke',
            id: 'a7d4e2b9-1c3f-4a8e-b6d2-9f0e5c7a1b34',
            tool: 'brush',
            color: '#111111',
            size: 4,
            opacity: 1,
            points: [120, 340, 126, 338, 133, 335],
          },
          {
            type: 'stroke',
            id: 'c91e5f3a-7b2d-4c6e-8a1f-2d4b6e8c0f52',
            tool: 'eraser',
            color: '#000000',
            size: 20,
            opacity: 1,
            points: [128, 337, 131, 336],
          },
        ],
      },
      {
        id: 'e5a3c7d1-9f2b-4e6a-8c4d-1b7f3a9e5c08',
        name: 'Reference',
        visible: true,
        locked: true,
        opacity: 0.5,
        shapes: [
          {
            type: 'image',
            id: 'f8b2d6e4-3a1c-4f7b-9e5d-7c2a4b6e8d19',
            referenceId: '6650f1c2a9b3e4d5f6a7b8c9',
            url: 'https://res.cloudinary.com/demo/image/upload/v1/toonverse/reference-1.jpg',
            x: 0,
            y: 0,
            w: 800,
            h: 600,
            opacity: 0.5,
          },
        ],
      },
    ],
  });
}

function makeLayer(id, overrides = {}) {
  return { id, name: id, visible: true, locked: false, opacity: 1, shapes: [], ...overrides };
}

function makeStroke(id, overrides = {}) {
  return {
    type: 'stroke',
    id,
    tool: 'brush',
    color: '#336699',
    size: 6,
    opacity: 0.8,
    points: [10, 10, 20, 20],
    ...overrides,
  };
}

function makeScene(layers) {
  return deepFreeze({ formatVersion: 1, width: 800, height: 600, layers });
}

// The Konva stage that React-Konva built for the most recent render.
function renderedStage() {
  return Konva.stages[Konva.stages.length - 1];
}

function layerIds(stage) {
  return stage.getLayers().map((layer) => layer.id());
}

function lineIds(layer) {
  return layer.getChildren().map((line) => line.id());
}

describe('CanvasStage', () => {
  it('renders the 6.3 example scene correctly', () => {
    render(<CanvasStage scene={exampleScene()} />);
    const stage = renderedStage();

    expect(stage.width()).toBe(800);
    expect(stage.height()).toBe(1200);
    expect(layerIds(stage)).toEqual([
      '3f2b8c1e-6a4d-4e7f-9b2a-5c1d8e3f0a71',
      'e5a3c7d1-9f2b-4e6a-8c4d-1b7f3a9e5c08',
    ]);

    const [drawing, reference] = stage.getLayers();
    expect(drawing.opacity()).toBe(1);
    expect(reference.opacity()).toBe(0.5);

    const [brush, eraser] = drawing.getChildren();
    expect(brush.getClassName()).toBe('Line');
    expect(brush.id()).toBe('a7d4e2b9-1c3f-4a8e-b6d2-9f0e5c7a1b34');
    expect(brush.points()).toEqual([120, 340, 126, 338, 133, 335]);
    expect(brush.stroke()).toBe('#111111');
    expect(brush.strokeWidth()).toBe(4);
    expect(brush.opacity()).toBe(1);
    expect(brush.tension()).toBe(0.5);
    expect(brush.lineCap()).toBe('round');
    expect(brush.lineJoin()).toBe('round');
    expect(brush.globalCompositeOperation()).toBe('source-over');

    expect(eraser.getClassName()).toBe('Line');
    expect(eraser.id()).toBe('c91e5f3a-7b2d-4c6e-8a1f-2d4b6e8c0f52');
    expect(eraser.points()).toEqual([128, 337, 131, 336]);
    expect(eraser.strokeWidth()).toBe(20);
    expect(eraser.tension()).toBe(0.5);
    expect(eraser.lineCap()).toBe('round');
    expect(eraser.lineJoin()).toBe('round');
    expect(eraser.globalCompositeOperation()).toBe('destination-out');

    // The reference image is not drawn until Task 7.23; its layer is still there, at its opacity.
    expect(reference.getChildren()).toHaveLength(0);
  });

  it('applies each stroke’s own colour, size and opacity', () => {
    render(
      <CanvasStage scene={makeScene([makeLayer('layer-a', { shapes: [makeStroke('s1')] })])} />,
    );
    const [line] = renderedStage().getLayers()[0].getChildren();

    expect(line.stroke()).toBe('#336699');
    expect(line.strokeWidth()).toBe(6);
    expect(line.opacity()).toBe(0.8);
  });

  it('draws layers bottom to top in scene order and shapes in array order', () => {
    const scene = makeScene([
      makeLayer('bottom', { shapes: [makeStroke('s1'), makeStroke('s2'), makeStroke('s3')] }),
      makeLayer('middle', { opacity: 0.25 }),
      makeLayer('top'),
    ]);
    render(<CanvasStage scene={scene} />);
    const stage = renderedStage();

    expect(layerIds(stage)).toEqual(['bottom', 'middle', 'top']);
    expect(stage.getLayers()[1].opacity()).toBe(0.25);
    expect(lineIds(stage.getLayers()[0])).toEqual(['s1', 's2', 's3']);
  });

  it('does not draw hidden layers and draws locked layers normally', () => {
    const scene = makeScene([
      makeLayer('hidden', { visible: false, shapes: [makeStroke('s1')] }),
      makeLayer('locked', { locked: true, shapes: [makeStroke('s2')] }),
    ]);
    render(<CanvasStage scene={scene} />);
    const stage = renderedStage();

    expect(layerIds(stage)).toEqual(['locked']);
    expect(lineIds(stage.getLayers()[0])).toEqual(['s2']);
  });

  it('skips image, bubble, text and unknown shapes without an error', () => {
    const scene = makeScene([
      makeLayer('layer-a', {
        shapes: [
          { type: 'image', id: 'i1', url: 'https://example.com/a.png', x: 0, y: 0, w: 10, h: 10 },
          { type: 'bubble', id: 'b1' },
          { type: 'text', id: 't1' },
          { type: 'circle', id: 'c1' },
          makeStroke('s1'),
        ],
      }),
    ]);
    render(<CanvasStage scene={scene} />);

    expect(lineIds(renderedStage().getLayers()[0])).toEqual(['s1']);
  });

  it('skips strokes whose points are not a valid list', () => {
    const invalid = [
      undefined,
      null,
      'points',
      {},
      [],
      [10],
      [10, 10, 20],
      [10, '10'],
      [10, NaN],
      [10, Infinity],
    ];
    const scene = makeScene([
      makeLayer('layer-a', {
        shapes: [
          ...invalid.map((points, index) => makeStroke(`bad-${index}`, { points })),
          makeStroke('single-point', { points: [10, 10] }),
          makeStroke('good'),
        ],
      }),
    ]);
    render(<CanvasStage scene={scene} />);

    expect(lineIds(renderedStage().getLayers()[0])).toEqual(['single-point', 'good']);
  });

  it('draws an empty scene as one layer with no lines', () => {
    render(<CanvasStage scene={makeScene([makeLayer('layer-a')])} />);
    const stage = renderedStage();

    expect(stage.getLayers()).toHaveLength(1);
    expect(stage.getLayers()[0].getChildren()).toHaveLength(0);
  });

  it('follows a new scene from its parent', () => {
    const first = makeScene([
      makeLayer('layer-a', { shapes: [makeStroke('s1')] }),
      makeLayer('layer-b', { shapes: [makeStroke('s2')] }),
    ]);
    const { rerender } = render(<CanvasStage scene={first} />);
    const stage = renderedStage();

    const second = makeScene([
      makeLayer('layer-a', { shapes: [makeStroke('s1'), makeStroke('s3', { tool: 'eraser' })] }),
      makeLayer('layer-b', { visible: false, shapes: [makeStroke('s2')] }),
    ]);
    rerender(<CanvasStage scene={second} />);

    expect(renderedStage()).toBe(stage);
    expect(layerIds(stage)).toEqual(['layer-a']);
    expect(lineIds(stage.getLayers()[0])).toEqual(['s1', 's3']);
    expect(stage.getLayers()[0].getChildren()[1].globalCompositeOperation()).toBe(
      'destination-out',
    );
  });

  it('never changes the scene it is given', () => {
    const scene = exampleScene();
    const before = structuredClone(scene);

    expect(() => render(<CanvasStage scene={scene} />)).not.toThrow();
    expect(scene).toEqual(before);
  });
});

const BRUSH = { color: '#336699', size: 6, opacity: 0.8 };

// Renders a stage that is ready to draw. pointer(type, x, y) sends an event from pointer 1 with
// the main button unless told otherwise; update(props) renders again with changed props.
function renderDrawing(props = {}) {
  const onStrokeEnd = vi.fn();
  let current = {
    scene: makeScene([makeLayer('layer-a')]),
    activeLayerId: 'layer-a',
    tool: 'brush',
    brush: BRUSH,
    onStrokeEnd,
    ...props,
  };
  const { container, rerender } = render(<CanvasStage {...current} />);
  const target = container.querySelector('.konvajs-content');

  return {
    onStrokeEnd,
    pointer(type, x, y, options = {}) {
      fireEvent[type](target, { clientX: x, clientY: y, pointerId: 1, button: 0, ...options });
    },
    update(changes) {
      current = { ...current, ...changes };
      rerender(<CanvasStage {...current} />);
    },
  };
}

// Every line on the stage, in drawing order.
function drawnLines() {
  return renderedStage().find('Line');
}

describe('CanvasStage drawing', () => {
  it('shows the stroke while drawing and reports it once, on pointer up', () => {
    const { onStrokeEnd, pointer } = renderDrawing();

    pointer('pointerDown', 10, 10);
    pointer('pointerMove', 20, 25);
    pointer('pointerMove', 30, 40);

    expect(onStrokeEnd).not.toHaveBeenCalled();
    const [line] = drawnLines();
    expect(line.points()).toEqual([10, 10, 20, 25, 30, 40]);
    expect(line.stroke()).toBe('#336699');
    expect(line.strokeWidth()).toBe(6);
    expect(line.opacity()).toBe(0.8);
    expect(line.globalCompositeOperation()).toBe('source-over');
    const draftId = line.id();

    pointer('pointerUp', 30, 40);

    expect(onStrokeEnd).toHaveBeenCalledTimes(1);
    expect(onStrokeEnd).toHaveBeenCalledWith('layer-a', {
      type: 'stroke',
      id: draftId,
      tool: 'brush',
      ...BRUSH,
      points: [10, 10, 20, 25, 30, 40],
    });
    // The parent did not add the stroke to the scene, so nothing is left on the stage.
    expect(drawnLines()).toHaveLength(0);
  });

  it('draws the draft on the active layer, above its other strokes', () => {
    const scene = makeScene([
      makeLayer('layer-a', { shapes: [makeStroke('s1')] }),
      makeLayer('layer-b', { shapes: [makeStroke('s2')] }),
    ]);
    const { pointer } = renderDrawing({ scene });

    pointer('pointerDown', 50, 50);

    const [layerA, layerB] = renderedStage().getLayers();
    expect(lineIds(layerA)).toEqual(['s1', expect.any(String)]);
    expect(lineIds(layerB)).toEqual(['s2']);
  });

  it.each(['pointerLeave', 'pointerCancel'])(
    '%s finishes the stroke with only the points already collected',
    (type) => {
      const { onStrokeEnd, pointer } = renderDrawing();

      pointer('pointerDown', 10, 10);
      pointer('pointerMove', 20, 20);
      pointer(type, 0, 0);

      expect(onStrokeEnd).toHaveBeenCalledTimes(1);
      expect(onStrokeEnd.mock.calls[0][1].points).toEqual([10, 10, 20, 20]);
    },
  );

  it('ignores further end events and moves after the stroke is finished', () => {
    const { onStrokeEnd, pointer } = renderDrawing();

    pointer('pointerDown', 10, 10);
    pointer('pointerUp', 10, 10);
    pointer('pointerLeave', 10, 10);
    pointer('pointerCancel', 10, 10);
    pointer('pointerUp', 10, 10);
    pointer('pointerMove', 40, 40);

    expect(onStrokeEnd).toHaveBeenCalledTimes(1);
    expect(drawnLines()).toHaveLength(0);
  });

  it('starts a new stroke, with a new id, after the last one', () => {
    const { onStrokeEnd, pointer } = renderDrawing();

    for (const x of [10, 50]) {
      pointer('pointerDown', x, 10);
      pointer('pointerUp', x, 10);
    }

    expect(onStrokeEnd).toHaveBeenCalledTimes(2);
    const [first, second] = onStrokeEnd.mock.calls.map(([, stroke]) => stroke);
    expect(first.id).not.toBe(second.id);
  });

  it('stores a tap as the same point twice and draws it as a very short line around it, a dot', () => {
    const { onStrokeEnd, pointer, update } = renderDrawing();

    pointer('pointerDown', 10, 15);
    expect(drawnLines()[0].points()).toEqual([9.995, 15, 10.005, 15]);
    pointer('pointerUp', 10, 15);

    const [, stroke] = onStrokeEnd.mock.calls[0];
    expect(stroke.points).toEqual([10, 15, 10, 15]);
    update({ scene: makeScene([makeLayer('layer-a', { shapes: [stroke] })]) });
    expect(drawnLines()[0].points()).toEqual([9.995, 15, 10.005, 15]);
  });

  it('draws any stroke whose points are all the same as a dot', () => {
    const shapes = [
      makeStroke('one', { points: [5, 5] }),
      makeStroke('three', { points: [5, 5, 5, 5, 5, 5] }),
      makeStroke('line', { points: [5, 5, 5, 6] }),
    ];
    render(<CanvasStage scene={makeScene([makeLayer('layer-a', { shapes })])} />);

    expect(drawnLines().map((line) => line.points())).toEqual([
      [4.995, 5, 5.005, 5],
      [4.995, 5, 5.005, 5],
      [5, 5, 5, 6],
    ]);
  });

  it('skips repeated points', () => {
    const { onStrokeEnd, pointer } = renderDrawing();

    pointer('pointerDown', 10, 10);
    pointer('pointerMove', 10, 10);
    pointer('pointerMove', 20, 20);
    pointer('pointerMove', 20, 20);
    pointer('pointerUp', 20, 20);

    expect(onStrokeEnd.mock.calls[0][1].points).toEqual([10, 10, 20, 20]);
  });

  it('takes the stage’s own zoom and position into account', () => {
    const { onStrokeEnd, pointer } = renderDrawing();
    renderedStage().scale({ x: 2, y: 2 });
    renderedStage().position({ x: 100, y: 50 });

    pointer('pointerDown', 120, 90);
    pointer('pointerUp', 120, 90);

    expect(onStrokeEnd.mock.calls[0][1].points).toEqual([10, 20, 10, 20]);
  });

  it.each([
    ['a locked layer', { scene: makeScene([makeLayer('layer-a', { locked: true })]) }],
    ['a hidden layer', { scene: makeScene([makeLayer('layer-a', { visible: false })]) }],
    ['a layer that is not in the scene', { activeLayerId: 'missing' }],
    ['no active layer', { activeLayerId: null }],
    ['a tool that does not draw', { tool: 'hand' }],
  ])('ignores drawing with %s', (_, props) => {
    const { onStrokeEnd, pointer } = renderDrawing(props);

    pointer('pointerDown', 10, 10);
    pointer('pointerMove', 20, 20);
    expect(drawnLines()).toHaveLength(0);
    pointer('pointerUp', 20, 20);

    expect(onStrokeEnd).not.toHaveBeenCalled();
  });

  it.each([1, 2])('ignores mouse button %i', (button) => {
    const { onStrokeEnd, pointer } = renderDrawing();

    pointer('pointerDown', 10, 10, { button });
    pointer('pointerMove', 20, 20);
    pointer('pointerUp', 20, 20, { button });

    expect(onStrokeEnd).not.toHaveBeenCalled();
  });

  it('ignores a second pointer while drawing', () => {
    const { onStrokeEnd, pointer } = renderDrawing();
    const second = { pointerId: 2 };

    pointer('pointerDown', 10, 10);
    pointer('pointerDown', 90, 90, second);
    pointer('pointerMove', 95, 95, second);
    pointer('pointerUp', 95, 95, second);
    expect(onStrokeEnd).not.toHaveBeenCalled();
    pointer('pointerMove', 20, 20);
    pointer('pointerUp', 20, 20);

    expect(onStrokeEnd).toHaveBeenCalledTimes(1);
    expect(onStrokeEnd.mock.calls[0][1].points).toEqual([10, 10, 20, 20]);
  });

  it.each([
    ['locked', [makeLayer('layer-a', { locked: true }), makeLayer('layer-b')]],
    ['hidden', [makeLayer('layer-a', { visible: false }), makeLayer('layer-b')]],
    ['removed', [makeLayer('layer-b')]],
  ])('drops the stroke when its layer is %s before it ends', (_, layers) => {
    const { onStrokeEnd, pointer, update } = renderDrawing();

    pointer('pointerDown', 10, 10);
    update({ scene: makeScene(layers), activeLayerId: 'layer-b' });
    pointer('pointerUp', 10, 10);

    expect(onStrokeEnd).not.toHaveBeenCalled();
    expect(drawnLines()).toHaveLength(0);
  });

  it('keeps the layer and settings the stroke started with', () => {
    const scene = makeScene([makeLayer('layer-a'), makeLayer('layer-b')]);
    const { onStrokeEnd, pointer, update } = renderDrawing({ scene });

    pointer('pointerDown', 10, 10);
    update({ activeLayerId: 'layer-b', brush: { color: '#ff0000', size: 50, opacity: 0.1 } });
    pointer('pointerMove', 20, 20);
    pointer('pointerUp', 20, 20);

    expect(onStrokeEnd).toHaveBeenCalledWith('layer-a', expect.objectContaining(BRUSH));
  });

  it('stops the page from scrolling while drawing with a finger', () => {
    const { container } = render(<CanvasStage scene={makeScene([makeLayer('layer-a')])} />);

    expect(container.querySelector('[data-testid="canvas-stage"]').classList).toContain(
      'touch-none',
    );
  });
});

describe('CanvasStage erasing', () => {
  it('shows the eraser stroke while erasing, on the active layer only, and reports it once', () => {
    const scene = makeScene([
      makeLayer('layer-1', { shapes: [makeStroke('s1')] }),
      makeLayer('layer-2', { shapes: [makeStroke('s2')] }),
    ]);
    const { onStrokeEnd, pointer } = renderDrawing({
      scene,
      activeLayerId: 'layer-2',
      tool: 'eraser',
    });

    pointer('pointerDown', 10, 10);
    pointer('pointerMove', 20, 20);

    const [layer1, layer2] = renderedStage().getLayers();
    expect(lineIds(layer1)).toEqual(['s1']);
    expect(layer2.getChildren()).toHaveLength(2);
    const preview = layer2.getChildren()[1];
    expect(preview.globalCompositeOperation()).toBe('destination-out');
    expect(preview.strokeWidth()).toBe(BRUSH.size);
    expect(preview.opacity()).toBe(BRUSH.opacity);
    expect(onStrokeEnd).not.toHaveBeenCalled();

    pointer('pointerUp', 20, 20);
    pointer('pointerLeave', 20, 20);
    expect(onStrokeEnd.mock.calls).toEqual([
      [
        'layer-2',
        {
          type: 'stroke',
          id: expect.any(String),
          tool: 'eraser',
          ...BRUSH,
          points: [10, 10, 20, 20],
        },
      ],
    ]);
  });

  it('erases a dot with a tap', () => {
    const { onStrokeEnd, pointer } = renderDrawing({ tool: 'eraser' });

    pointer('pointerDown', 10, 10);
    pointer('pointerUp', 10, 10);

    expect(onStrokeEnd.mock.calls[0][1]).toMatchObject({
      tool: 'eraser',
      points: [10, 10, 10, 10],
    });
  });

  it.each(['pointerLeave', 'pointerCancel'])('finishes the eraser stroke on %s', (type) => {
    const { onStrokeEnd, pointer } = renderDrawing({ tool: 'eraser' });

    pointer('pointerDown', 10, 10);
    pointer('pointerMove', 20, 20);
    pointer(type, 90, 90);

    expect(onStrokeEnd).toHaveBeenCalledTimes(1);
    expect(onStrokeEnd.mock.calls[0][1]).toMatchObject({
      tool: 'eraser',
      points: [10, 10, 20, 20],
    });
  });

  it.each([
    ['locked', { locked: true }],
    ['hidden', { visible: false }],
  ])('does not erase on a %s layer, even when it changes during the stroke', (_, change) => {
    const blocked = makeScene([makeLayer('layer-a', change)]);
    const first = renderDrawing({ tool: 'eraser', scene: blocked });
    first.pointer('pointerDown', 10, 10);
    first.pointer('pointerUp', 10, 10);
    expect(first.onStrokeEnd).not.toHaveBeenCalled();

    const second = renderDrawing({ tool: 'eraser' });
    second.pointer('pointerDown', 10, 10);
    second.update({ scene: blocked });
    second.pointer('pointerUp', 10, 10);
    expect(second.onStrokeEnd).not.toHaveBeenCalled();
    expect(drawnLines()).toHaveLength(0);
  });

  it.each([
    ['eraser', 'brush'],
    ['brush', 'eraser'],
  ])('keeps the %s for the whole stroke when the tool changes to the %s', (tool, nextTool) => {
    const { onStrokeEnd, pointer, update } = renderDrawing({ tool });

    pointer('pointerDown', 10, 10);
    update({ tool: nextTool });
    pointer('pointerMove', 20, 20);
    pointer('pointerUp', 20, 20);
    pointer('pointerDown', 30, 30);
    pointer('pointerUp', 30, 30);

    expect(onStrokeEnd.mock.calls.map(([, stroke]) => stroke.tool)).toEqual([tool, nextTool]);
  });
});

describe('CanvasStage zoom', () => {
  const AREA = { width: 1000, height: 500 };
  const VIEW = { scale: 0.5, x: 300, y: 100 };

  it('fills the viewing area and puts the panel where the view says', () => {
    const { container } = render(
      <CanvasStage scene={makeScene([makeLayer('layer-a')])} {...AREA} view={VIEW} />,
    );

    const stage = renderedStage();
    expect(stage.size()).toEqual(AREA);
    expect(stage.position()).toEqual({ x: 300, y: 100 });
    expect(stage.scale()).toEqual({ x: 0.5, y: 0.5 });
    // The white panel behind the stage: 800 by 600 at 50%.
    const { left, top, width, height } = container.querySelector(
      '[data-testid="canvas-panel"]',
    ).style;
    expect([left, top, width, height]).toEqual(['300px', '100px', '400px', '300px']);
  });

  it('clips every layer to the panel, so nothing outside it is shown', () => {
    render(
      <CanvasStage scene={makeScene([makeLayer('a'), makeLayer('b')])} {...AREA} view={VIEW} />,
    );

    const layers = renderedStage().getLayers();
    expect(layers).toHaveLength(2);
    layers.forEach((layer) => {
      expect(layer.clip()).toEqual({ x: 0, y: 0, width: 800, height: 600 });
    });
  });

  it.each([0.25, 0.5, 1, 3, 4])('stores the panel’s own points at a scale of %f', (scale) => {
    const view = { scale, x: -40, y: 30 };
    const { onStrokeEnd, pointer } = renderDrawing({ ...AREA, view });
    const send = (type, x, y) => pointer(type, view.x + x * scale, view.y + y * scale);

    send('pointerDown', 200, 100);
    send('pointerMove', 240, 60);
    send('pointerUp', 240, 60);

    const stroke = onStrokeEnd.mock.calls[0][1];
    [200, 100, 240, 60].forEach((value, index) => {
      expect(stroke.points[index]).toBeCloseTo(value, 6);
    });
    expect(stroke.size).toBe(BRUSH.size);
  });

  it.each([
    ['left', 299, 200],
    ['right', 701, 200],
    ['top', 500, 99],
    ['bottom', 500, 401],
  ])('does not start a stroke outside the panel (%s)', (_, x, y) => {
    const { onStrokeEnd, pointer } = renderDrawing({ ...AREA, view: VIEW });

    pointer('pointerDown', x, y);
    pointer('pointerMove', 500, 250);
    expect(drawnLines()).toHaveLength(0);
    pointer('pointerUp', 500, 250);

    expect(onStrokeEnd).not.toHaveBeenCalled();
  });

  it('lets one stroke go over the edge and come back', () => {
    const { onStrokeEnd, pointer } = renderDrawing({ ...AREA, view: VIEW });

    pointer('pointerDown', 310, 200);
    pointer('pointerMove', 280, 200);
    pointer('pointerMove', 320, 200);
    pointer('pointerUp', 320, 200);

    expect(onStrokeEnd).toHaveBeenCalledTimes(1);
    expect(onStrokeEnd.mock.calls[0][1].points).toEqual([20, 200, -40, 200, 40, 200]);
  });

  it('reports the wheel with the pointer’s place, and stops the page from scrolling', () => {
    const onWheelZoom = vi.fn();
    const { container } = render(
      <CanvasStage
        scene={makeScene([makeLayer('layer-a')])}
        {...AREA}
        view={VIEW}
        onWheelZoom={onWheelZoom}
      />,
    );

    const notPrevented = fireEvent.wheel(container.querySelector('.konvajs-content'), {
      clientX: 420,
      clientY: 180,
      deltaY: -100,
    });

    expect(notPrevented).toBe(false);
    expect(onWheelZoom).toHaveBeenCalledTimes(1);
    const [point, wheel] = onWheelZoom.mock.calls[0];
    expect(point).toMatchObject({ x: 420, y: 180 });
    expect(wheel.deltaY).toBe(-100);
  });

  it('does not zoom during a stroke, but still stops the page from scrolling', () => {
    const onWheelZoom = vi.fn();
    const { onStrokeEnd, pointer } = renderDrawing({ onWheelZoom });
    const turn = () =>
      fireEvent.wheel(document.querySelector('.konvajs-content'), {
        clientX: 20,
        clientY: 20,
        deltaY: 100,
      });

    pointer('pointerDown', 10, 10);
    expect(turn()).toBe(false);
    expect(onWheelZoom).not.toHaveBeenCalled();
    pointer('pointerUp', 10, 10);
    expect(onStrokeEnd).toHaveBeenCalledTimes(1);

    turn();
    expect(onWheelZoom).toHaveBeenCalledTimes(1);
  });
});

describe('CanvasStage pan', () => {
  const VIEW = { scale: 0.5, x: 300, y: 100 };

  // Renders a stage with the hand tool whose view follows onPan, as in the editor. A browser sends a
  // pointer event and a mouse event for every mouse action, and so does mouse(type, x, y).
  function renderPan(props = {}) {
    const onPan = vi.fn();
    const onWheelZoom = vi.fn();
    const stage = renderDrawing({ tool: 'hand', view: VIEW, onPan, onWheelZoom, ...props });
    onPan.mockImplementation((place) => stage.update({ view: { scale: 0.5, ...place } }));
    const target = document.querySelector('.konvajs-content');
    return {
      ...stage,
      onPan,
      onWheelZoom,
      mouse(type, x, y, options = {}) {
        stage.pointer(`pointer${type}`, x, y, options);
        fireEvent[`mouse${type}`](target, { clientX: x, clientY: y, button: 0, ...options });
      },
      wheel: (options = {}) =>
        fireEvent.wheel(target, { clientX: 400, clientY: 200, deltaY: -100, ...options }),
    };
  }

  it('moves the stage and the white panel together, and draws nothing', () => {
    const { onPan, onStrokeEnd, mouse } = renderPan();

    mouse('Down', 400, 200);
    mouse('Move', 450, 180);
    mouse('Move', 380, 260);
    mouse('Up', 380, 260);

    expect(onPan.mock.calls).toEqual([[{ x: 350, y: 80 }], [{ x: 280, y: 160 }]]);
    expect(renderedStage().position()).toEqual({ x: 280, y: 160 });
    const { left, top } = document.querySelector('[data-testid="canvas-panel"]').style;
    expect([left, top]).toEqual(['280px', '160px']);
    expect(drawnLines()).toHaveLength(0);
    expect(onStrokeEnd).not.toHaveBeenCalled();

    mouse('Move', 500, 300);
    expect(onPan).toHaveBeenCalledTimes(2);
  });

  it('can start beside the panel, and does not need a layer that can be drawn on', () => {
    const { onPan, mouse } = renderPan({
      scene: makeScene([makeLayer('layer-a', { locked: true })]),
    });

    mouse('Down', 10, 10);
    mouse('Move', 30, 50);
    mouse('Up', 30, 50);

    expect(onPan).toHaveBeenLastCalledWith({ x: 320, y: 140 });
  });

  it('goes on outside the viewing area', () => {
    const { onPan, mouse, pointer } = renderPan();
    mouse('Down', 400, 200);
    mouse('Move', 450, 200);

    pointer('pointerLeave', 900, 200);
    fireEvent.mouseMove(document.body, { clientX: 1400, clientY: 200 });
    fireEvent.mouseUp(document.body, { clientX: 1400, clientY: 200 });
    fireEvent.mouseMove(document.body, { clientX: 1500, clientY: 200 });

    expect(onPan).toHaveBeenCalledTimes(2);
    expect(onPan).toHaveBeenLastCalledWith({ x: 1300, y: 100 });
  });

  it('does not count a click as a pan', () => {
    const { onPan, mouse } = renderPan();

    mouse('Down', 400, 200);
    mouse('Up', 400, 200);

    expect(onPan).not.toHaveBeenCalled();
  });

  it.each([1, 2])('ignores mouse button %i', (button) => {
    const { onPan, mouse } = renderPan();

    mouse('Down', 400, 200, { button });
    mouse('Move', 450, 200, { button });
    mouse('Move', 480, 200, { button });
    mouse('Up', 480, 200, { button });

    expect(onPan).not.toHaveBeenCalled();
    expect(renderedStage().position()).toEqual({ x: 300, y: 100 });
  });

  it.each(['brush', 'eraser'])('does not move with the %s', (tool) => {
    const { onPan, onStrokeEnd, mouse } = renderPan({ tool });

    mouse('Down', 400, 200);
    mouse('Move', 450, 200);
    mouse('Up', 450, 200);

    expect(onPan).not.toHaveBeenCalled();
    expect(onStrokeEnd).toHaveBeenCalledTimes(1);
  });

  it('stops when the tool changes, and draws only after a new press', () => {
    const { onPan, onStrokeEnd, mouse, update } = renderPan();
    mouse('Down', 400, 200);
    mouse('Move', 450, 200);

    update({ tool: 'brush' });
    mouse('Move', 500, 200);
    mouse('Up', 500, 200);
    expect(onPan).toHaveBeenCalledTimes(1);
    expect(onStrokeEnd).not.toHaveBeenCalled();

    // The panel is at (350, 100) now, at 50%.
    mouse('Down', 400, 200);
    mouse('Up', 400, 200);
    expect(onStrokeEnd.mock.calls[0][1].points).toEqual([100, 200, 100, 200]);
  });

  it('does not zoom while the button is down, but still stops the page from scrolling', () => {
    const { onWheelZoom, mouse, wheel } = renderPan();

    mouse('Down', 400, 200);
    expect(wheel({ buttons: 1 })).toBe(false);
    mouse('Move', 450, 200);
    expect(wheel({ buttons: 1 })).toBe(false);
    expect(onWheelZoom).not.toHaveBeenCalled();
    mouse('Up', 450, 200);

    wheel();
    expect(onWheelZoom).toHaveBeenCalledTimes(1);
  });

  it('shows a hand as the mouse cursor only while it can pan', () => {
    const { update } = renderPan();
    const cursors = () =>
      document.querySelector('[data-testid="canvas-stage"]').className.match(/\S*cursor-\S+/g);
    expect(cursors()).toEqual(['cursor-grab', 'active:cursor-grabbing']);

    update({ tool: 'brush' });
    expect(cursors()).toBeNull();
  });

  it('says when a stroke starts and ends, also when the stroke is dropped', () => {
    const onDrawingChange = vi.fn();
    const { onStrokeEnd, pointer, update } = renderDrawing({ onDrawingChange });
    pointer('pointerDown', 10, 10);
    pointer('pointerMove', 20, 20);
    expect(onDrawingChange.mock.calls).toEqual([[true]]);

    update({ scene: makeScene([makeLayer('layer-a', { locked: true })]) });
    pointer('pointerUp', 20, 20);

    expect(onDrawingChange.mock.calls).toEqual([[true], [false]]);
    expect(onStrokeEnd).not.toHaveBeenCalled();
  });
});

// jsdom paints nothing, so where the ink really appears was measured in the browser. These tests check
// what that depends on: a canvas that is not stretched and starts on a whole screen pixel.
describe('CanvasStage on scaled displays', () => {
  const stageBox = () => document.querySelector('[data-testid="canvas-stage"]');

  describe('size', () => {
    const { pixelRatio } = Konva;
    afterEach(() => {
      Konva.pixelRatio = pixelRatio;
    });

    it.each([
      // scaling, the viewing area, and the stage that needs whole screen pixels
      [1, [807, 629], [807, 629]],
      [1.25, [806, 628], [808, 628]],
      [1.25, [807, 629], [808, 632]],
      [1.25, [809, 633], [812, 636]],
      [1.5, [806, 628], [806, 628]],
      [1.5, [807, 629], [808, 630]],
      [1.75, [807, 629], [808, 632]],
      [2, [807, 629], [807, 629]],
      // The browser's own zoom at 110%.
      [1.1, [807, 629], [810, 630]],
    ])('at %s, a %j area gets a %j stage', (ratio, [width, height], size) => {
      Konva.pixelRatio = ratio;
      render(
        <CanvasStage scene={makeScene([makeLayer('layer-a')])} width={width} height={height} />,
      );
      const stage = renderedStage();
      const canvas = stage.getLayers()[0].getCanvas();

      expect([stage.width(), stage.height()]).toEqual(size);
      expect(canvas.getWidth() / ratio).toBeCloseTo(size[0], 6);
      expect(canvas.getHeight() / ratio).toBeCloseTo(size[1], 6);
      // The element around it keeps the area's size and hides the rest.
      expect(stageBox().style.width).toBe(`${width}px`);
      expect(stageBox().style.height).toBe(`${height}px`);
      expect(stageBox().classList).toContain('overflow-hidden');
    });

    it('uses the best size nearby when none is exact', () => {
      Konva.pixelRatio = 1.0123;
      render(<CanvasStage scene={makeScene([makeLayer('layer-a')])} width={810} height={600} />);

      const width = renderedStage().width();

      // 810 pixels need 819.96 screen pixels, which would lose almost a whole one.
      expect(width).toBeGreaterThan(810);
      expect(width).toBeLessThanOrEqual(850);
      expect((width * 1.0123) % 1).toBeLessThan(0.02);
    });
  });

  describe('place', () => {
    let rectSpy;
    let own;
    afterEach(() => {
      rectSpy.mockRestore();
      vi.unstubAllGlobals();
    });

    const moved = (side) => parseFloat(stageBox().style[side]) || 0;
    const place = () => ({ left: own.left + moved('left'), top: own.top + moved('top') });

    // The stage's element is at own.left and own.top on the page, plus what it was moved by.
    function renderAt(ratio, left, top, props) {
      own = { left, top };
      vi.stubGlobal('devicePixelRatio', ratio);
      rectSpy = vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockImplementation(() => ({ ...place(), width: 0, height: 0 }));
      return renderDrawing(props);
    }

    function expectOnScreenPixel(ratio) {
      for (const position of Object.values(place())) {
        expect(Math.abs(position * ratio - Math.round(position * ratio))).toBeLessThan(0.02);
      }
      // Half a screen pixel, and the browser's rounding.
      expect(Math.abs(moved('left') * ratio)).toBeLessThan(0.52);
      expect(Math.abs(moved('top') * ratio)).toBeLessThan(0.52);
    }

    it.each([1, 1.25, 1.5, 2])('starts on a whole screen pixel at %s after a press', (ratio) => {
      const { onStrokeEnd, pointer } = renderAt(ratio, 13.390625, 139.59375);

      pointer('pointerDown', 113, 239);
      pointer('pointerUp', 113, 239);

      expectOnScreenPixel(ratio);
      // The stroke starts at the pointer's place on the panel, which has moved along.
      const { left, top } = place();
      const [x, y] = onStrokeEnd.mock.calls[0][1].points;
      expect(x).toBeCloseTo(113 - left, 10);
      expect(y).toBeCloseTo(239 - top, 10);
    });

    it('stays where it is when it already starts on a whole screen pixel', () => {
      const { pointer } = renderAt(1.25, 12.8, 138.4);

      pointer('pointerDown', 113, 239);

      expect(stageBox().style.left).toBe('');
      expect(stageBox().style.top).toBe('');
    });

    it('does not move again on the next press, also from exactly half a pixel', () => {
      const { pointer } = renderAt(1, 13.5, 139.5);
      pointer('pointerDown', 113, 239);
      pointer('pointerUp', 113, 239);
      const first = place();
      expectOnScreenPixel(1);

      pointer('pointerDown', 113, 239);

      expect(place()).toEqual(first);
    });

    it('never adds its moves up when the page changes between strokes', () => {
      const { pointer } = renderAt(1, 13, 139);
      for (let press = 0; press < 4; press += 1) {
        own = { left: own.left + 0.40625, top: own.top + 0.296875 };
        pointer('pointerDown', 113, 239);
        pointer('pointerUp', 113, 239);
        expectOnScreenPixel(1);
      }
    });

    it('stays in place when the stage renders again', () => {
      const { pointer, update } = renderAt(1, 13.25, 139.25);
      pointer('pointerDown', 113, 239);
      const first = place();

      update({ width: 700, height: 500 });

      expect(place()).toEqual(first);
      expect(stageBox().style.width).toBe('700px');
    });
  });
});

describe('CanvasStage speed', () => {
  // Three layers with two strokes each. A dot is a special case: its points are made for the drawing,
  // so without memo it would count as changed in every render.
  function busyScene() {
    const dot = { points: [30, 30, 30, 30] };
    return makeScene(
      ['bottom', 'middle', 'top'].map((id) =>
        makeLayer(id, { shapes: [makeStroke(`${id}-line`), makeStroke(`${id}-dot`, dot)] }),
      ),
    );
  }

  // Reports what happens from now on: the ids of the layers that ask to be painted again, and of the
  // lines that get new settings. react-konva does both only for something that changed.
  function watchWork() {
    const painted = new Set();
    const changed = new Set();
    for (const layer of renderedStage().getLayers()) {
      vi.spyOn(layer, 'batchDraw').mockImplementation(() => painted.add(layer.id()));
    }
    for (const line of drawnLines()) {
      const setAttrs = line.setAttrs.bind(line);
      vi.spyOn(line, 'setAttrs').mockImplementation((attrs) => {
        changed.add(line.id());
        return setAttrs(attrs);
      });
    }
    return { painted, changed };
  }

  it.each(['brush', 'eraser'])(
    'paints only the active layer while drawing with the %s, and leaves finished strokes alone',
    (tool) => {
      const { pointer } = renderDrawing({ scene: busyScene(), activeLayerId: 'middle', tool });
      const { painted, changed } = watchWork();

      pointer('pointerDown', 100, 100);
      pointer('pointerMove', 120, 110);
      pointer('pointerMove', 140, 120);

      expect([...painted]).toEqual(['middle']);
      expect([...changed]).toEqual([]);
      const lines = renderedStage().getLayers()[1].getChildren();
      expect(lines).toHaveLength(3);
      expect(lines[2].points()).toEqual([100, 100, 120, 110, 140, 120]);
    },
  );

  it('works out no stroke again when the view moves or zooms', () => {
    const { update } = renderDrawing({ scene: busyScene() });
    const { changed } = watchWork();

    update({ view: { scale: 2, x: 30, y: 40 } });
    update({ view: { scale: 2, x: 50, y: 60 } });

    expect([...changed]).toEqual([]);
    expect(renderedStage().scaleX()).toBe(2);
    expect(renderedStage().position()).toEqual({ x: 50, y: 60 });
  });

  it('paints only the layer a finished stroke is added to, and only that layer when it is undone', () => {
    const scene = busyScene();
    const { update } = renderDrawing({ scene });
    const { painted } = watchWork();

    update({ scene: sceneReducer(scene, addShape('top', makeStroke('new'))) });
    expect([...painted]).toEqual(['top']);
    expect(lineIds(renderedStage().getLayers()[2])).toEqual(['top-line', 'top-dot', 'new']);

    painted.clear();
    update({ scene });
    expect([...painted]).toEqual(['top']);
    expect(lineIds(renderedStage().getLayers()[2])).toEqual(['top-line', 'top-dot']);
  });

  it('changes no stroke when a layer is hidden, shown, locked or moved', () => {
    let scene = busyScene();
    const { update } = renderDrawing({ scene });
    const apply = (action) => {
      scene = sceneReducer(scene, action);
      update({ scene });
    };
    const { changed } = watchWork();

    apply(setLayerLock('bottom', true));
    apply(moveLayer('bottom', 'up'));
    expect(layerIds(renderedStage())).toEqual(['middle', 'bottom', 'top']);
    apply(setLayerVisibility('middle', false));
    expect(layerIds(renderedStage())).toEqual(['bottom', 'top']);
    apply(setLayerVisibility('middle', true));
    expect(layerIds(renderedStage())).toEqual(['middle', 'bottom', 'top']);
    expect(lineIds(renderedStage().getLayers()[0])).toEqual(['middle-line', 'middle-dot']);

    expect([...changed]).toEqual([]);
  });

  it('does not look for strokes under the pointer', () => {
    render(<CanvasStage scene={busyScene()} />);
    for (const layer of renderedStage().getLayers()) {
      expect(layer.isListening()).toBe(false);
    }
    expect(renderedStage().isListening()).toBe(true);
  });
});
