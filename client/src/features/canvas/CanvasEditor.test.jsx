import { render, screen } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import CanvasEditor from './CanvasEditor.jsx';
import { createEmptyScene, PANEL_WIDTH, SCENE_FORMAT_VERSION } from './utils/scene.js';

// Task 6.4: the canvas editor's skeleton. The editor takes scene and onChange, and shows an
// empty React-Konva stage the size of the scene.

// jsdom has no 2D canvas drawing, and Konva needs a canvas context to build a stage. For these
// tests only, every canvas gets a stand-in context that accepts any setting and does nothing when
// drawn on. Drawing itself is checked in the browser, not here.
function fakeContext() {
  const values = {};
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
