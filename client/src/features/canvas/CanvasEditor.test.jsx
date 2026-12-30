import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import CanvasEditor from './CanvasEditor.jsx';
import LayersPanel from './components/LayersPanel.jsx';
import { renameLayer } from './state/sceneReducer.js';
import useCanvasEditor, { DEFAULT_TOOL_SETTINGS } from './useCanvasEditor.js';
import { createEmptyScene, PANEL_WIDTH, SCENE_FORMAT_VERSION } from './utils/scene.js';

// Task 6.4: the canvas editor's skeleton. The editor takes scene and onChange, and shows an
// empty React-Konva stage the size of the scene.
// Task 6.9: the editor connects the brush to the useCanvasEditor hook.
// Task 6.10: the toolbar's brush settings apply to the next stroke.
// Task 6.11: the eraser, chosen in the toolbar, erases on the active layer.
// Task 6.12: the chosen colour applies to the next stroke, and used colours become recent colours.
// Task 6.13: the layers panel changes the layers, one undo step per change.
// Task 6.14: no layer can be added at the layer limit.
// Task 6.15: the undo and redo buttons and keys use the hook's history.
// Task 6.16: the wheel and the zoom buttons change the view, never the drawing or its history.
// Task 6.17: the hand tool and holding Space move the view.
// Task 6.18: strokes start under the pointer at any zoom, also after panning.
// Task 6.20: the wheel's zoom glides, and stops when a stroke or a pan starts.

// The real hook, wrapped so the tests can reach what it returned to the editor.
vi.mock('./useCanvasEditor.js', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, default: vi.fn(actual.default) };
});

// The real panel, wrapped so a test can call onAdd without its button, which stops at the limit too.
vi.mock('./components/LayersPanel.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, default: vi.fn(actual.default) };
});

function currentEditor() {
  return useCanvasEditor.mock.results.at(-1).value;
}

// jsdom has no 2D canvas drawing, and Konva needs a canvas context to build a stage. For these
// tests only, every canvas gets a stand-in context that accepts any setting and does nothing when
// drawn on. Drawing itself is checked in the browser, not here.
// When Konva creates its first shape it fills a small test canvas with rgb(40, 40, 40) and reads
// it back, to detect browsers that add noise to canvas pixels; the stand-in returns those pixels.
function fakeImageData(x, y, width = 1, height = 1) {
  if (width === 1 && height === 1) return { data: new Uint8ClampedArray(4) };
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

// The wheel's zoom takes a few pictures of the browser. This waits for that many of them.
async function showPictures(count) {
  for (let picture = 0; picture < count; picture += 1) {
    await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  }
}

describe('createEmptyScene', () => {
  it('makes a format version 1 scene, 800 wide, with one empty layer', () => {
    const scene = createEmptyScene();

    expect(scene.formatVersion).toBe(SCENE_FORMAT_VERSION);
    expect(scene.formatVersion).toBe(1);
    expect(scene.width).toBe(PANEL_WIDTH);
    expect(scene.height).toBe(1200);
    expect(scene.layers).toHaveLength(1);
    expect(scene.layers[0]).toEqual({
      id: expect.any(String),
      name: 'Layer 1',
      visible: true,
      locked: false,
      opacity: 1,
      shapes: [],
    });
  });

  it("uses the panel's height and a new layer id each time", () => {
    const first = createEmptyScene({ height: 600 });
    const second = createEmptyScene({ height: 600 });

    expect(first.height).toBe(600);
    expect(first.layers[0].id).not.toBe(second.layers[0].id);
  });
});

describe('CanvasEditor', () => {
  it('renders an empty stage the size of the scene', () => {
    const { container } = render(
      <CanvasEditor scene={createEmptyScene({ height: 600 })} onChange={vi.fn()} />,
    );

    expect(screen.getByRole('region', { name: 'Canvas editor' })).toBeTruthy();
    const stage = screen.getByTestId('canvas-stage');
    expect(stage.getAttribute('aria-label')).toBe('Drawing canvas');

    // Konva puts its drawing area in a div with the stage's size.
    const content = container.querySelector('.konvajs-content');
    expect(content).toBeTruthy();
    expect(content.style.width).toBe('800px');
    expect(content.style.height).toBe('600px');
    // Empty: the new panel's one empty layer is drawn (Task 6.8), so Konva has one layer canvas.
    expect(content.querySelectorAll('canvas')).toHaveLength(1);
  });

  it('follows a new scene size from its parent', () => {
    const { container, rerender } = render(
      <CanvasEditor scene={createEmptyScene({ height: 600 })} onChange={vi.fn()} />,
    );

    rerender(<CanvasEditor scene={createEmptyScene({ height: 2400 })} onChange={vi.fn()} />);

    expect(container.querySelector('.konvajs-content').style.height).toBe('2400px');
  });

  it('does not change the scene or call onChange on its own', () => {
    const scene = createEmptyScene();
    const before = structuredClone(scene);
    const onChange = vi.fn();

    render(<CanvasEditor scene={scene} onChange={onChange} />);

    expect(onChange).not.toHaveBeenCalled();
    expect(scene).toEqual(before);
  });
});

// Draws one stroke through the given points, [[x, y], ...], with the main button.
function drawStroke(container, points) {
  const target = container.querySelector('.konvajs-content');
  const at = ([x, y]) => ({ clientX: x, clientY: y, pointerId: 1, button: 0 });
  fireEvent.pointerDown(target, at(points[0]));
  points.slice(1).forEach((point) => fireEvent.pointerMove(target, at(point)));
  fireEvent.pointerUp(target, at(points.at(-1)));
}

describe('CanvasEditor drawing', () => {
  it('makes one stroke exactly one undo step, and redo brings it back', () => {
    const { container } = render(<CanvasEditor scene={createEmptyScene()} onChange={vi.fn()} />);

    drawStroke(container, [
      [10, 10],
      [20, 20],
      [30, 30],
    ]);
    const drawn = currentEditor().scene;
    expect(drawn.layers[0].shapes).toHaveLength(1);
    expect(currentEditor().canUndo).toBe(true);

    act(() => currentEditor().undo());
    expect(currentEditor().scene.layers[0].shapes).toHaveLength(0);
    expect(currentEditor().canUndo).toBe(false);

    act(() => currentEditor().redo());
    expect(currentEditor().scene).toBe(drawn);
    expect(currentEditor().canRedo).toBe(false);
  });

  it('calls onChange once per stroke, with the default brush settings, and only at the end', () => {
    const scene = createEmptyScene();
    const before = structuredClone(scene);
    const onChange = vi.fn();
    const { container } = render(<CanvasEditor scene={scene} onChange={onChange} />);
    const target = container.querySelector('.konvajs-content');

    fireEvent.pointerDown(target, { clientX: 10, clientY: 10, pointerId: 1, button: 0 });
    fireEvent.pointerMove(target, { clientX: 20, clientY: 20, pointerId: 1 });
    expect(onChange).not.toHaveBeenCalled();
    expect(currentEditor().canUndo).toBe(false);
    fireEvent.pointerUp(target, { clientX: 20, clientY: 20, pointerId: 1, button: 0 });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].layers[0].shapes).toEqual([
      {
        type: 'stroke',
        id: expect.any(String),
        tool: 'brush',
        color: DEFAULT_TOOL_SETTINGS.brushColor,
        size: DEFAULT_TOOL_SETTINGS.brushSize,
        opacity: DEFAULT_TOOL_SETTINGS.brushOpacity,
        points: [10, 10, 20, 20],
      },
    ]);
    expect(scene).toEqual(before);
  });

  it('draws on the active layer: the top one, or the one that was chosen', () => {
    const scene = createEmptyScene();
    scene.layers.push({ ...createEmptyScene().layers[0], name: 'Layer 2' });
    const { container } = render(<CanvasEditor scene={scene} onChange={vi.fn()} />);
    const shapeCounts = () => currentEditor().scene.layers.map((layer) => layer.shapes.length);

    drawStroke(container, [[10, 10]]);
    expect(shapeCounts()).toEqual([0, 1]);

    act(() => currentEditor().setActiveLayerId(scene.layers[0].id));
    drawStroke(container, [[20, 20]]);
    expect(shapeCounts()).toEqual([1, 1]);
  });
});

describe('CanvasEditor toolbar', () => {
  const sizeSlider = () => screen.getByRole('slider', { name: 'Size' });
  const opacitySlider = () => screen.getByRole('slider', { name: 'Opacity' });

  it('starts with the brush selected, 4 px and 100%', () => {
    render(<CanvasEditor scene={createEmptyScene()} onChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Brush' }).getAttribute('aria-pressed')).toBe('true');
    expect(sizeSlider().getAttribute('aria-valuetext')).toBe('4 px');
    expect(opacitySlider().getAttribute('aria-valuetext')).toBe('100%');
  });

  it('uses a changed size and opacity for the next stroke and leaves earlier strokes alone', () => {
    const { container } = render(<CanvasEditor scene={createEmptyScene()} onChange={vi.fn()} />);
    drawStroke(container, [
      [10, 10],
      [20, 20],
    ]);

    fireEvent.change(sizeSlider(), { target: { value: '30' } });
    fireEvent.change(opacitySlider(), { target: { value: '45' } });
    drawStroke(container, [
      [30, 30],
      [40, 40],
    ]);

    expect(screen.getByText('30 px')).toBeTruthy();
    expect(screen.getByText('45%')).toBeTruthy();
    const strokes = currentEditor().scene.layers[0].shapes;
    expect(strokes.map(({ size, opacity }) => [size, opacity])).toEqual([
      [4, 1],
      [30, 0.45],
    ]);
  });

  it('does not change the scene, add an undo step or call onChange for a setting', () => {
    const scene = createEmptyScene();
    const onChange = vi.fn();
    render(<CanvasEditor scene={scene} onChange={onChange} />);

    fireEvent.change(sizeSlider(), { target: { value: '30' } });
    fireEvent.change(opacitySlider(), { target: { value: '45' } });

    expect(onChange).not.toHaveBeenCalled();
    expect(currentEditor().scene).toBe(scene);
    expect(currentEditor().canUndo).toBe(false);
  });

  it('selects the brush again from another tool', () => {
    render(<CanvasEditor scene={createEmptyScene()} onChange={vi.fn()} />);
    const brushButton = screen.getByRole('button', { name: 'Brush' });

    act(() => currentEditor().setTool('eraser'));
    expect(brushButton.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(brushButton);
    expect(currentEditor().tool).toBe('brush');
    expect(brushButton.getAttribute('aria-pressed')).toBe('true');
  });

  it('keeps the toolbar outside the viewing area, which does not scroll', () => {
    render(<CanvasEditor scene={createEmptyScene()} onChange={vi.fn()} />);

    const viewport = screen.getByTestId('canvas-viewport');
    expect(viewport.contains(screen.getByTestId('canvas-stage'))).toBe(true);
    expect(viewport.contains(screen.getByRole('group', { name: 'Drawing tools' }))).toBe(false);
    expect(screen.getByTestId('canvas-stage').closest('.overflow-auto')).toBeNull();
  });
});

describe('CanvasEditor eraser', () => {
  const chooseTool = (name) => fireEvent.click(screen.getByRole('button', { name }));

  it('erases on layer 2 and leaves layer 1 untouched, as one undo step', () => {
    const scene = createEmptyScene();
    scene.layers.push({ ...createEmptyScene().layers[0], name: 'Layer 2' });
    const [layer1Id, layer2Id] = scene.layers.map((layer) => layer.id);
    const onChange = vi.fn();
    const { container } = render(<CanvasEditor scene={scene} onChange={onChange} />);
    const line = [
      [10, 10],
      [50, 10],
    ];
    act(() => currentEditor().setActiveLayerId(layer1Id));
    drawStroke(container, line);
    act(() => currentEditor().setActiveLayerId(layer2Id));
    drawStroke(container, line);
    const before = currentEditor().scene;
    onChange.mockClear();

    chooseTool('Eraser');
    fireEvent.change(screen.getByRole('slider', { name: 'Size' }), { target: { value: '30' } });
    fireEvent.change(screen.getByRole('slider', { name: 'Opacity' }), { target: { value: '45' } });
    drawStroke(container, line);

    const erased = currentEditor().scene;
    expect(onChange.mock.calls).toEqual([[erased]]);
    // The same objects: layer 1 and the stroke on layer 2 were not changed.
    expect(erased.layers[0]).toBe(before.layers[0]);
    expect(erased.layers[1].shapes).toHaveLength(2);
    expect(erased.layers[1].shapes[0]).toBe(before.layers[1].shapes[0]);
    expect(erased.layers[1].shapes[1]).toEqual({
      type: 'stroke',
      id: expect.any(String),
      tool: 'eraser',
      color: DEFAULT_TOOL_SETTINGS.brushColor,
      size: 30,
      opacity: 0.45,
      points: [10, 10, 50, 10],
    });

    act(() => currentEditor().undo());
    expect(currentEditor().scene).toBe(before);
    act(() => currentEditor().redo());
    expect(currentEditor().scene).toBe(erased);
  });

  it('draws again after going back to the brush, above the eraser stroke', () => {
    const { container } = render(<CanvasEditor scene={createEmptyScene()} onChange={vi.fn()} />);

    chooseTool('Eraser');
    expect(screen.getByRole('button', { name: 'Eraser' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    // Nothing is there to erase; the stroke is still recorded.
    drawStroke(container, [[10, 10]]);
    chooseTool('Brush');
    drawStroke(container, [[10, 10]]);

    const { shapes } = currentEditor().scene.layers[0];
    expect(shapes.map((shape) => shape.tool)).toEqual(['eraser', 'brush']);
  });
});

describe('CanvasEditor colours', () => {
  const colorInput = () => screen.getByLabelText('Colour');
  const chooseColor = (value) => fireEvent.input(colorInput(), { target: { value } });
  const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
  const recentLabels = () =>
    within(screen.getByRole('group', { name: 'Recent colours' }))
      .queryAllByRole('button')
      .map((swatch) => swatch.getAttribute('aria-label'));
  const strokeColors = () => currentEditor().scene.layers[0].shapes.map(({ color }) => color);

  it('uses a chosen colour for the next stroke and leaves earlier strokes alone', () => {
    const { container } = render(<CanvasEditor scene={createEmptyScene()} onChange={vi.fn()} />);
    drawStroke(container, [[10, 10]]);
    const [first] = currentEditor().scene.layers[0].shapes;

    click('Red');
    drawStroke(container, [[20, 20]]);
    chooseColor('#12ab34');
    drawStroke(container, [[30, 30]]);
    click('Recent Red');
    drawStroke(container, [[40, 40]]);

    expect(strokeColors()).toEqual(['#111111', '#e53935', '#12ab34', '#e53935']);
    expect(currentEditor().scene.layers[0].shapes[0]).toBe(first);
  });

  it('keeps the colour of a stroke that is being drawn when another one is chosen', () => {
    const { container } = render(<CanvasEditor scene={createEmptyScene()} onChange={vi.fn()} />);
    const target = container.querySelector('.konvajs-content');

    fireEvent.pointerDown(target, { clientX: 10, clientY: 10, pointerId: 1, button: 0 });
    click('Red');
    fireEvent.pointerMove(target, { clientX: 20, clientY: 20, pointerId: 1 });
    fireEvent.pointerUp(target, { clientX: 20, clientY: 20, pointerId: 1, button: 0 });

    expect(strokeColors()).toEqual(['#111111']);
    expect(recentLabels()).toEqual(['Recent Black']);
    expect(currentEditor().brushColor).toBe('#e53935');
  });

  it('does not change the scene, add an undo step or call onChange for a colour', () => {
    const scene = createEmptyScene();
    const onChange = vi.fn();
    render(<CanvasEditor scene={scene} onChange={onChange} />);

    click('Red');
    chooseColor('#12ab34');

    expect(currentEditor().brushColor).toBe('#12ab34');
    expect(onChange).not.toHaveBeenCalled();
    expect(currentEditor().scene).toBe(scene);
    expect(currentEditor().canUndo).toBe(false);
  });

  it('adds a recent colour only when a brush stroke in it is finished', () => {
    const { container } = render(<CanvasEditor scene={createEmptyScene()} onChange={vi.fn()} />);
    const target = container.querySelector('.konvajs-content');

    click('Red');
    chooseColor('#12ab34');
    expect(recentLabels()).toEqual([]);
    fireEvent.pointerDown(target, { clientX: 10, clientY: 10, pointerId: 1, button: 0 });
    fireEvent.pointerMove(target, { clientX: 20, clientY: 20, pointerId: 1 });
    expect(recentLabels()).toEqual([]);
    fireEvent.pointerUp(target, { clientX: 20, clientY: 20, pointerId: 1, button: 0 });

    expect(recentLabels()).toEqual(['Recent #12ab34']);
  });

  it('does not count a stroke that a locked layer ignores', () => {
    const scene = createEmptyScene();
    scene.layers[0].locked = true;
    const { container } = render(<CanvasEditor scene={scene} onChange={vi.fn()} />);

    drawStroke(container, [[10, 10]]);

    expect(recentLabels()).toEqual([]);
  });

  it('keeps the eraser selected when a colour is chosen, and does not count eraser strokes', () => {
    const { container } = render(<CanvasEditor scene={createEmptyScene()} onChange={vi.fn()} />);

    click('Eraser');
    click('Red');
    drawStroke(container, [[10, 10]]);
    expect(currentEditor().tool).toBe('eraser');
    expect(recentLabels()).toEqual([]);

    click('Brush');
    drawStroke(container, [[10, 10]]);
    expect(strokeColors()).toEqual(['#e53935', '#e53935']);
    expect(recentLabels()).toEqual(['Recent Red']);
  });

  it('shows the 8 newest colours once each, and undo and redo leave them alone', () => {
    const { container } = render(<CanvasEditor scene={createEmptyScene()} onChange={vi.fn()} />);
    const colors = Array.from({ length: 9 }, (_, index) => `#00000${index + 1}`);
    colors.forEach((color) => {
      chooseColor(color);
      drawStroke(container, [[10, 10]]);
    });
    const newestFirst = colors.slice(1).reverse();
    expect(recentLabels()).toEqual(newestFirst.map((color) => `Recent ${color}`));

    click('Recent #000005');
    drawStroke(container, [[10, 10]]);
    const afterReuse = ['#000005', ...newestFirst.filter((color) => color !== '#000005')];
    expect(recentLabels()).toEqual(afterReuse.map((color) => `Recent ${color}`));

    act(() => currentEditor().undo());
    act(() => currentEditor().redo());
    expect(recentLabels()).toEqual(afterReuse.map((color) => `Recent ${color}`));
  });
});

describe('CanvasEditor layers', () => {
  const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
  const layerNames = () => currentEditor().scene.layers.map((layer) => layer.name);
  const shapeCounts = () => currentEditor().scene.layers.map((layer) => layer.shapes.length);
  const activeName = () =>
    currentEditor().scene.layers.find((layer) => layer.id === currentEditor().activeLayerId).name;

  function rename(name) {
    click('Rename');
    const field = screen.getByRole('textbox', { name: 'Layer name' });
    fireEvent.change(field, { target: { value: `${name}!` } });
    fireEvent.change(field, { target: { value: name } });
    fireEvent.keyDown(field, { key: 'Enter' });
  }

  // Layers 1 (bottom), 2 and 3 (top), each with one stroke. Nothing has been chosen or changed yet.
  function renderThreeLayers() {
    const scene = createEmptyScene();
    scene.layers = [1, 2, 3].map((number) => ({
      ...createEmptyScene().layers[0],
      name: `Layer ${number}`,
      shapes: [
        {
          type: 'stroke',
          id: `stroke-${number}`,
          tool: 'brush',
          color: '#111111',
          size: 4,
          opacity: 1,
          points: [10, 10, 20, 20],
        },
      ],
    }));
    const onChange = vi.fn();
    const { container } = render(<CanvasEditor scene={scene} onChange={onChange} />);
    return { scene, onChange, container };
  }

  it.each([
    ['add', () => click('+ Add layer'), ({ layers }) => layers.length === 4],
    [
      'delete',
      () => {
        click('Delete');
        click('Delete layer');
      },
      ({ layers }) => layers.length === 2,
    ],
    ['rename', () => rename('Sky'), ({ layers }) => layers[2].name === 'Sky'],
    ['move', () => click('Move down'), ({ layers }) => layers[1].name === 'Layer 3'],
    ['hide', () => click('Hide Layer 2'), ({ layers }) => layers[1].visible === false],
    ['lock', () => click('Lock Layer 2'), ({ layers }) => layers[1].locked === true],
  ])('makes %s exactly one undo step, and redo repeats it', (_name, change, isChanged) => {
    const { scene, onChange } = renderThreeLayers();

    change();
    const changed = currentEditor().scene;
    expect(isChanged(changed)).toBe(true);
    expect(onChange.mock.calls).toEqual([[changed]]);

    act(() => currentEditor().undo());
    expect(currentEditor().scene).toBe(scene);
    expect(currentEditor().canUndo).toBe(false);

    act(() => currentEditor().redo());
    expect(currentEditor().scene).toBe(changed);
    expect(currentEditor().canRedo).toBe(false);
  });

  it('adds no undo step for selecting, a cancelled delete, or an empty or unchanged name', () => {
    const { scene, onChange } = renderThreeLayers();

    click('Layer 1');
    click('Delete');
    click('Cancel');
    rename('   ');
    rename('Layer 1');

    expect(onChange).not.toHaveBeenCalled();
    expect(currentEditor().scene).toBe(scene);
    expect(currentEditor().canUndo).toBe(false);
  });

  it('makes a new layer active, on top, even when another one was chosen', () => {
    const { container } = renderThreeLayers();
    click('Layer 1');

    click('+ Add layer');
    expect(layerNames()).toEqual(['Layer 1', 'Layer 2', 'Layer 3', 'Layer 4']);
    expect(activeName()).toBe('Layer 4');

    drawStroke(container, [[10, 10]]);
    expect(shapeCounts()).toEqual([1, 1, 1, 1]);
  });

  it('keeps the active layer active when it moves, and through undo and redo', () => {
    const { container } = renderThreeLayers();
    expect(activeName()).toBe('Layer 3');

    click('Move down');
    expect(layerNames()).toEqual(['Layer 1', 'Layer 3', 'Layer 2']);
    expect(activeName()).toBe('Layer 3');
    act(() => currentEditor().undo());
    expect(activeName()).toBe('Layer 3');
    act(() => currentEditor().redo());
    expect(activeName()).toBe('Layer 3');

    drawStroke(container, [[10, 10]]);
    expect(shapeCounts()).toEqual([1, 2, 1]);
  });

  it('makes the layer below a deleted one active, or the one above the bottom layer', () => {
    renderThreeLayers();
    const deleteActive = () => {
      click('Delete');
      click('Delete layer');
    };

    click('Layer 2');
    deleteActive();
    expect(layerNames()).toEqual(['Layer 1', 'Layer 3']);
    expect(activeName()).toBe('Layer 1');

    deleteActive();
    expect(layerNames()).toEqual(['Layer 3']);
    expect(activeName()).toBe('Layer 3');
  });

  it('keeps a hidden or locked layer active but does not draw on it', () => {
    const { container } = renderThreeLayers();

    click('Hide Layer 3');
    drawStroke(container, [[10, 10]]);
    click('Show Layer 3');
    click('Lock Layer 3');
    drawStroke(container, [[10, 10]]);
    expect(activeName()).toBe('Layer 3');
    expect(shapeCounts()).toEqual([1, 1, 1]);

    click('Unlock Layer 3');
    drawStroke(container, [[10, 10]]);
    expect(shapeCounts()).toEqual([1, 1, 2]);
  });

  it('keeps the layers panel outside the viewing area', () => {
    renderThreeLayers();

    const viewport = screen.getByTestId('canvas-viewport');
    expect(viewport.contains(screen.getByRole('region', { name: 'Layers' }))).toBe(false);
  });
});

describe('CanvasEditor layer limit', () => {
  const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
  const layerCount = () => currentEditor().scene.layers.length;
  const canAdd = () =>
    !screen.getByRole('button', { name: '+ Add layer' }).hasAttribute('aria-disabled');

  function renderLayers(count) {
    const scene = createEmptyScene();
    scene.layers = Array.from({ length: count }, (_, index) => ({
      ...createEmptyScene().layers[0],
      name: `Layer ${index + 1}`,
    }));
    const onChange = vi.fn();
    const { container } = render(<CanvasEditor scene={scene} onChange={onChange} />);
    return { scene, onChange, container };
  }

  it('adds the tenth layer but not an eleventh', () => {
    const { onChange } = renderLayers(9);

    click('+ Add layer');
    expect(layerCount()).toBe(10);
    const full = currentEditor().scene;
    const active = currentEditor().activeLayerId;
    click('+ Add layer');

    expect(currentEditor().scene).toBe(full);
    expect(currentEditor().activeLayerId).toBe(active);
    expect(onChange).toHaveBeenCalledTimes(1);
    act(() => currentEditor().undo());
    expect(currentEditor().canUndo).toBe(false);
  });

  it('refuses a layer at the limit even when the panel asks for one', () => {
    const { scene, onChange } = renderLayers(10);

    act(() => LayersPanel.mock.lastCall[0].onAdd());

    expect(currentEditor().scene).toBe(scene);
    expect(currentEditor().canUndo).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('follows undo and redo across the limit, and a refused layer keeps redo', () => {
    renderLayers(9);
    click('+ Add layer');
    const full = currentEditor().scene;
    click('Hide Layer 1');

    act(() => currentEditor().undo());
    expect(canAdd()).toBe(false);
    click('+ Add layer');
    expect(currentEditor().canRedo).toBe(true);

    act(() => currentEditor().undo());
    expect([layerCount(), canAdd()]).toEqual([9, true]);
    act(() => currentEditor().redo());
    expect(currentEditor().scene).toBe(full);
    expect(canAdd()).toBe(false);
  });

  it('can add again after a delete, and undo brings the full drawing back', () => {
    const { scene } = renderLayers(10);

    click('Delete');
    expect([layerCount(), canAdd()]).toEqual([9, true]);
    click('+ Add layer');
    expect([layerCount(), canAdd()]).toEqual([10, false]);

    act(() => currentEditor().undo());
    act(() => currentEditor().undo());
    expect(currentEditor().scene).toBe(scene);
    expect(canAdd()).toBe(false);
  });

  it('still selects, hides, locks, renames, moves and draws at the limit', () => {
    const { container } = renderLayers(10);

    click('Layer 5');
    click('Hide Layer 1');
    click('Lock Layer 2');
    click('Rename');
    const field = screen.getByRole('textbox', { name: 'Layer name' });
    fireEvent.change(field, { target: { value: 'Sky' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    click('Move up');
    drawStroke(container, [[10, 10]]);

    const { layers } = currentEditor().scene;
    expect(layers).toHaveLength(10);
    expect([layers[0].visible, layers[1].locked]).toEqual([false, true]);
    expect([layers[5].name, layers[5].shapes.length]).toEqual(['Sky', 1]);
  });

  it('keeps every layer of a drawing that is over the limit, and only blocks adding', () => {
    const { scene, onChange } = renderLayers(12);
    click('+ Add layer');
    expect(currentEditor().scene).toBe(scene);
    expect(onChange).not.toHaveBeenCalled();

    click('Delete');
    click('Delete');
    expect([layerCount(), canAdd()]).toEqual([10, false]);
    click('Delete');
    expect([layerCount(), canAdd()]).toEqual([9, true]);
  });
});

describe('CanvasEditor undo and redo', () => {
  const button = (name) => screen.getByRole('button', { name });
  const click = (name) => fireEvent.click(button(name));
  const press = (key, options = {}, target = document.body) =>
    fireEvent.keyDown(target, { key, ctrlKey: true, ...options });
  const canUse = () => ['Undo', 'Redo'].map((name) => !button(name).hasAttribute('aria-disabled'));
  const strokeCount = () => currentEditor().scene.layers[0].shapes.length;
  const layerNames = () => currentEditor().scene.layers.map((layer) => layer.name);

  function renderEditor() {
    const scene = createEmptyScene();
    const onChange = vi.fn();
    const { container } = render(<CanvasEditor scene={scene} onChange={onChange} />);
    return { scene, onChange, container };
  }

  it('has buttons that follow the history, and report each change once', () => {
    const { scene, onChange, container } = renderEditor();
    expect(canUse()).toEqual([false, false]);
    click('Undo');
    click('Redo');
    expect(onChange).not.toHaveBeenCalled();

    drawStroke(container, [[10, 10]]);
    const drawn = currentEditor().scene;
    expect(canUse()).toEqual([true, false]);

    click('Undo');
    expect(currentEditor().scene).toBe(scene);
    expect(canUse()).toEqual([false, true]);

    click('Redo');
    expect(currentEditor().scene).toBe(drawn);
    expect(canUse()).toEqual([true, false]);
    expect(onChange.mock.calls).toEqual([[drawn], [scene], [drawn]]);
  });

  it.each([
    ['Ctrl+Shift+Z', () => press('Z', { shiftKey: true })],
    ['Ctrl+Y', () => press('y')],
  ])('undoes with Ctrl+Z and redoes with %s', (_name, redo) => {
    const { scene, container } = renderEditor();
    drawStroke(container, [[10, 10]]);
    const drawn = currentEditor().scene;

    press('z');
    expect(currentEditor().scene).toBe(scene);
    redo();
    expect(currentEditor().scene).toBe(drawn);
  });

  it('goes 50 steps back and forward, and no further', () => {
    const { scene, onChange } = renderEditor();
    // 51 renames, 'Step 1' to 'Step 51': quick to run, and the name tells which step is shown.
    act(() => {
      for (let step = 1; step <= 51; step += 1) {
        currentEditor().dispatch(renameLayer(scene.layers[0].id, `Step ${step}`));
      }
    });
    onChange.mockClear();

    for (let step = 50; step >= 1; step -= 1) {
      press('z');
      expect(layerNames()).toEqual([`Step ${step}`]);
    }
    expect(canUse()).toEqual([false, true]);
    press('z');
    expect(layerNames()).toEqual(['Step 1']);

    for (let step = 2; step <= 51; step += 1) {
      press('y');
      expect(layerNames()).toEqual([`Step ${step}`]);
    }
    expect(canUse()).toEqual([true, false]);
    press('y');
    expect(layerNames()).toEqual(['Step 51']);
    expect(onChange).toHaveBeenCalledTimes(100);
  });

  it('cannot redo any more after a new change', () => {
    const { container } = renderEditor();
    drawStroke(container, [[10, 10]]);
    press('z');

    drawStroke(container, [
      [20, 20],
      [30, 30],
    ]);

    expect(canUse()).toEqual([true, false]);
    press('y');
    expect(currentEditor().scene.layers[0].shapes.map((stroke) => stroke.points)).toEqual([
      [20, 20, 30, 30],
    ]);
  });

  it('does nothing while a layer is being renamed, and works again afterwards', () => {
    const { container } = renderEditor();
    drawStroke(container, [[10, 10]]);
    click('Rename');
    const field = screen.getByRole('textbox', { name: 'Layer name' });
    fireEvent.change(field, { target: { value: 'Sky' } });

    // Checked after every key: an undo and a redo together would leave the drawing as it was.
    const before = currentEditor().scene;
    press('z', {}, field);
    expect(currentEditor().scene).toBe(before);
    press('Z', { shiftKey: true }, field);
    press('y', {}, field);
    expect(currentEditor().scene).toBe(before);
    expect(screen.getByRole('textbox', { name: 'Layer name' }).value).toBe('Sky');

    fireEvent.keyDown(field, { key: 'Enter' });
    expect(layerNames()).toEqual(['Sky']);
    press('z', {}, document.activeElement);
    expect([layerNames(), strokeCount()]).toEqual([['Layer 1'], 1]);
  });

  it('does nothing while the delete question is open, so the layer it names is deleted', () => {
    const { container } = renderEditor();
    drawStroke(container, [[10, 10]]);
    click('+ Add layer');
    drawStroke(container, [[20, 20]]);
    click('+ Add layer');
    click('Layer 2');
    click('Delete');
    const before = currentEditor().scene;

    press('z', {}, button('Cancel'));
    press('z');
    expect(currentEditor().scene).toBe(before);
    expect(screen.getByRole('heading', { name: 'Delete "Layer 2"?' })).toBeTruthy();
    click('Delete layer');
    expect(layerNames()).toEqual(['Layer 1', 'Layer 3']);

    press('z');
    expect(currentEditor().scene).toBe(before);
  });

  it('works while a slider or the colour input has the focus', () => {
    const { container } = renderEditor();
    drawStroke(container, [[10, 10]]);
    drawStroke(container, [[20, 20]]);

    press('z', {}, screen.getByRole('slider', { name: 'Size' }));
    expect(strokeCount()).toBe(1);
    press('z', {}, screen.getByLabelText('Colour'));
    expect(strokeCount()).toBe(0);
  });

  it('undoes an earlier stroke during an unfinished one, which is then added as usual', () => {
    const { container } = renderEditor();
    drawStroke(container, [[10, 10]]);
    const target = container.querySelector('.konvajs-content');
    fireEvent.pointerDown(target, { clientX: 20, clientY: 20, pointerId: 1, button: 0 });

    press('z');
    expect([strokeCount(), ...canUse()]).toEqual([0, false, true]);
    fireEvent.pointerMove(target, { clientX: 30, clientY: 30, pointerId: 1 });
    fireEvent.pointerUp(target, { clientX: 30, clientY: 30, pointerId: 1, button: 0 });

    expect(currentEditor().scene.layers[0].shapes.map((stroke) => stroke.points)).toEqual([
      [20, 20, 30, 30],
    ]);
    expect(canUse()).toEqual([true, false]);
  });

  it('drops an unfinished stroke when undo removes its layer', () => {
    const { container } = renderEditor();
    click('+ Add layer');
    const target = container.querySelector('.konvajs-content');
    fireEvent.pointerDown(target, { clientX: 20, clientY: 20, pointerId: 1, button: 0 });

    press('z');
    fireEvent.pointerUp(target, { clientX: 20, clientY: 20, pointerId: 1, button: 0 });

    expect([layerNames(), strokeCount()]).toEqual([['Layer 1'], 0]);
    expect(canUse()).toEqual([false, true]);
  });
});

describe('CanvasEditor zoom', () => {
  // The viewing area is 1000 by 632 here, so an 800 by 1200 panel is fitted at 50%, at (300, 16).
  let layoutSpies;
  beforeEach(() => {
    const element = HTMLElement.prototype;
    layoutSpies = [
      vi.spyOn(element, 'clientWidth', 'get').mockReturnValue(1000),
      vi.spyOn(element, 'clientHeight', 'get').mockReturnValue(632),
      // Konva compares the drawing area's real size with clientWidth; both must be the same here.
      vi
        .spyOn(element, 'getBoundingClientRect')
        .mockReturnValue({ left: 0, top: 0, width: 1000, height: 632 }),
    ];
  });
  afterEach(() => {
    layoutSpies.forEach((spy) => spy.mockRestore());
  });

  const press = (name) => fireEvent.click(screen.getByRole('button', { name }));
  const percentage = () =>
    within(screen.getByRole('group', { name: 'Zoom' })).getByText(/%$/).textContent;

  function renderEditor(scene = createEmptyScene()) {
    const onChange = vi.fn();
    const { container, rerender } = render(<CanvasEditor scene={scene} onChange={onChange} />);
    return {
      container,
      onChange,
      show: (nextScene) => rerender(<CanvasEditor scene={nextScene} onChange={onChange} />),
      wheel: (deltaY, x = 500, y = 300) =>
        fireEvent.wheel(container.querySelector('.konvajs-content'), {
          clientX: x,
          clientY: y,
          deltaY,
        }),
    };
  }

  it('starts with the whole panel, and Fit goes back to it', async () => {
    const { wheel } = renderEditor();
    expect(percentage()).toBe('50%');

    press('Zoom in');
    expect(percentage()).toBe('75%');
    press('Zoom out');
    expect(percentage()).toBe('50%');
    wheel(-100);
    await showPictures(5);
    expect(percentage()).toBe('58%');
    press('Fit');

    expect(percentage()).toBe('50%');
    expect(screen.getByTestId('canvas-panel').style.left).toBe('300px');
  });

  it('draws under the pointer after zooming with the wheel at that place', async () => {
    const { container, onChange, wheel } = renderEditor();
    // At 50% and (300, 16), this is the panel's point (200, 300). It stays there while zooming.
    wheel(-200, 400, 166);
    wheel(-200, 400, 166);
    await showPictures(12);
    expect(percentage()).toBe('90%');

    drawStroke(container, [[400, 166]]);

    const [x, y] = onChange.mock.calls[0][0].layers[0].shapes[0].points;
    expect(x).toBeCloseTo(200, 6);
    expect(y).toBeCloseTo(300, 6);
  });

  it.each(['Brush', 'Eraser', 'Hand'])(
    'stops zooming when the pointer is pressed with the %s',
    async (name) => {
      const { container, wheel } = renderEditor();
      press(name);
      wheel(-200, 400, 166);
      wheel(-200, 400, 166);
      await showPictures(2);
      const target = container.querySelector('.konvajs-content');
      const at = { clientX: 400, clientY: 166, pointerId: 1, button: 0 };

      fireEvent.pointerDown(target, at);

      const stoppedAt = percentage();
      expect(parseInt(stoppedAt, 10)).toBeGreaterThan(50);
      expect(parseInt(stoppedAt, 10)).toBeLessThan(90);
      await showPictures(5);
      expect(percentage()).toBe(stoppedAt);
      fireEvent.pointerUp(target, at);
      await showPictures(5);
      expect(percentage()).toBe(stoppedAt);
    },
  );

  it('does not change the scene or the history, and undo leaves the zoom alone', async () => {
    const { container, onChange, wheel } = renderEditor();
    wheel(-100);
    await showPictures(5);
    press('Zoom in');
    press('Fit');
    expect(onChange).not.toHaveBeenCalled();
    expect(currentEditor().canUndo).toBe(false);

    drawStroke(container, [[500, 300]]);
    press('Zoom in');
    press('Undo');

    expect(currentEditor().scene.layers[0].shapes).toHaveLength(0);
    expect(percentage()).toBe('75%');
  });

  it('fits again when the panel gets another size', () => {
    const { show } = renderEditor();
    press('Zoom in');

    show(createEmptyScene({ height: 2400 }));

    expect(percentage()).toBe('25%');
  });
});

describe('CanvasEditor pan', () => {
  // As in the zoom tests: the panel is fitted at 50%, at (300, 16).
  let layoutSpies;
  beforeEach(() => {
    const element = HTMLElement.prototype;
    layoutSpies = [
      vi.spyOn(element, 'clientWidth', 'get').mockReturnValue(1000),
      vi.spyOn(element, 'clientHeight', 'get').mockReturnValue(632),
      vi
        .spyOn(element, 'getBoundingClientRect')
        .mockReturnValue({ left: 0, top: 0, width: 1000, height: 632 }),
    ];
  });
  afterEach(() => {
    layoutSpies.forEach((spy) => spy.mockRestore());
  });

  const button = (name) => screen.getByRole('button', { name });
  const isSelected = (name) => button(name).getAttribute('aria-pressed') === 'true';
  const spaceDown = (target = document.body) => fireEvent.keyDown(target, { key: ' ' });
  const spaceUp = (target = document.body) => fireEvent.keyUp(target, { key: ' ' });
  const panelPlace = () => {
    const { left, top } = screen.getByTestId('canvas-panel').style;
    return [parseFloat(left), parseFloat(top)];
  };

  // The pointer starts over the canvas.
  function renderEditor() {
    const onChange = vi.fn();
    const { container } = render(<CanvasEditor scene={createEmptyScene()} onChange={onChange} />);
    const target = container.querySelector('.konvajs-content');
    fireEvent.pointerEnter(screen.getByTestId('canvas-viewport'));
    function mouse(type, x, y) {
      const at = { clientX: x, clientY: y, button: 0 };
      fireEvent[`pointer${type}`](target, { ...at, pointerId: 1 });
      fireEvent[`mouse${type}`](target, at);
    }
    return {
      container,
      onChange,
      mouse,
      drag([x, y], [toX, toY]) {
        mouse('Down', x, y);
        mouse('Move', toX, toY);
        mouse('Up', toX, toY);
      },
      wheel: (deltaY, x, y) => fireEvent.wheel(target, { clientX: x, clientY: y, deltaY }),
    };
  }

  it('moves the view with the hand tool, without a change, an undo step or a stroke', () => {
    const { drag, onChange } = renderEditor();
    fireEvent.click(button('Hand'));
    expect(isSelected('Hand')).toBe(true);

    drag([500, 300], [560, 250]);

    expect(panelPlace()).toEqual([360, -34]);
    expect(onChange).not.toHaveBeenCalled();
    expect(currentEditor().canUndo).toBe(false);
    expect(isSelected('Hand')).toBe(true);
  });

  it.each(['Brush', 'Eraser', 'Hand'])('pans while Space is held, and goes back to %s', (name) => {
    const { drag, onChange } = renderEditor();
    fireEvent.click(button(name));

    spaceDown();
    expect(isSelected('Hand')).toBe(true);
    expect(currentEditor().tool).toBe(name.toLowerCase());
    drag([500, 300], [560, 250]);
    spaceUp();

    expect(panelPlace()).toEqual([360, -34]);
    expect(isSelected(name)).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('stops the pan when Space is released first, and does not draw until a new press', () => {
    const { mouse, onChange } = renderEditor();
    spaceDown();
    mouse('Down', 500, 300);
    mouse('Move', 560, 300);

    spaceUp();
    mouse('Move', 600, 300);
    mouse('Up', 600, 300);

    expect(panelPlace()).toEqual([360, 16]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('finishes a stroke normally when Space is pressed during it, and pans only after a new press', () => {
    const { drag, mouse, onChange } = renderEditor();
    mouse('Down', 400, 116);
    spaceDown();
    expect(isSelected('Brush')).toBe(true);
    mouse('Move', 450, 116);
    mouse('Up', 450, 116);
    expect(onChange.mock.calls[0][0].layers[0].shapes[0].points).toEqual([200, 200, 300, 200]);
    expect(panelPlace()).toEqual([300, 16]);

    // Still the same press of Space: the brush draws.
    drag([400, 200], [450, 200]);
    expect(onChange).toHaveBeenCalledTimes(2);

    spaceUp();
    spaceDown();
    drag([400, 200], [450, 200]);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(panelPlace()).toEqual([350, 16]);
  });

  it('leaves Space to the buttons while the pointer is not over the canvas', () => {
    renderEditor();
    fireEvent.pointerLeave(screen.getByTestId('canvas-viewport'));

    // fireEvent returns true when nothing stopped the browser's own action.
    expect(spaceDown(button('Eraser'))).toBe(true);
    expect(isSelected('Hand')).toBe(false);
    expect(spaceUp(button('Eraser'))).toBe(true);
  });

  it('has no limit, and Fit brings the panel back', () => {
    const { drag } = renderEditor();
    fireEvent.click(button('Hand'));
    drag([10, 10], [990, 620]);
    drag([10, 10], [990, 620]);
    expect(panelPlace()).toEqual([2260, 1236]);

    fireEvent.click(button('Fit'));

    expect(panelPlace()).toEqual([300, 16]);
  });

  it('draws under the pointer after panning and zooming, and undo leaves the view alone', async () => {
    const { container, drag, onChange, wheel } = renderEditor();
    spaceDown();
    drag([500, 300], [560, 250]);
    spaceUp();
    // At 50% and (360, -34), this is the panel's point (200, 300). It stays there while zooming.
    wheel(-200, 460, 116);
    await showPictures(8);
    expect(panelPlace()[0]).toBeLessThan(359);

    drawStroke(container, [[460, 116]]);
    const [x, y] = onChange.mock.calls[0][0].layers[0].shapes[0].points;
    expect(x).toBeCloseTo(200, 6);
    expect(y).toBeCloseTo(300, 6);

    const place = panelPlace();
    fireEvent.click(button('Undo'));
    expect(currentEditor().scene.layers[0].shapes).toHaveLength(0);
    expect(panelPlace()).toEqual(place);
  });

  // The zoom buttons keep the middle of the viewing area, (500, 316), at the panel's middle, (400, 600).
  // After the pan, that point of the panel is at (560, 266), at any zoom.
  it.each([
    ['Brush', 50, 0],
    ['Brush', 100, 2],
    ['Brush', 300, 5],
    ['Eraser', 50, 0],
    ['Eraser', 100, 2],
    ['Eraser', 300, 5],
  ])('%s: after panning, starts exactly under the pointer at zoom %i', (name, percent, zoomIns) => {
    const { container, drag, onChange } = renderEditor();
    for (let press = 0; press < zoomIns; press += 1) {
      fireEvent.click(button('Zoom in'));
    }
    const zoom = within(screen.getByRole('group', { name: 'Zoom' }));
    expect(zoom.getByText(`${percent}%`)).toBeTruthy();
    fireEvent.click(button('Hand'));
    drag([500, 300], [560, 250]);
    fireEvent.click(button(name));

    drawStroke(container, [
      [560, 266],
      [580, 246],
    ]);

    const [stroke] = onChange.mock.calls[0][0].layers[0].shapes;
    expect(stroke.tool).toBe(name.toLowerCase());
    // How far a stored point is from the pointer on the screen, in pixels.
    const scale = percent / 100;
    const [x1, y1, x2, y2] = stroke.points;
    expect(Math.hypot(x1 - 400, y1 - 600) * scale).toBeLessThanOrEqual(0.02);
    expect(
      Math.hypot(x2 - (400 + 20 / scale), y2 - (600 - 20 / scale)) * scale,
    ).toBeLessThanOrEqual(0.02);
  });
});
