import Konva from 'konva';
import { render } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import CanvasStage from './CanvasStage.jsx';

// Task 6.8: the stage draws the scene: one Konva layer per visible scene layer, and each stroke as
// a Line. jsdom cannot paint pixels, so these tests check the Konva layers and lines that are
// built, not the picture itself.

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
