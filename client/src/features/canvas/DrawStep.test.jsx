import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import DrawStep from './DrawStep.jsx';
import { createEmptyScene } from './utils/scene.js';

// The Draw step (Task 6.21) with the real canvas editor. Only the browser's canvas is replaced, because
// jsdom can't draw. How the drawing looks is checked in the browser, not here.

// Konva fills a small canvas with rgb(40, 40, 40) and reads it back when it starts.
function fakeContext() {
  const getImageData = (x, y, width, height) => ({
    data: new Uint8ClampedArray(width * height * 4).fill(40),
  });
  return new Proxy({ getImageData }, { get: (target, key) => target[key] ?? (() => {}) });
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

function layerRows() {
  return within(screen.getByRole('list', { name: 'Layers, top to bottom' })).getAllByRole(
    'listitem',
  );
}

function addLayer() {
  fireEvent.click(screen.getByRole('button', { name: '+ Add layer' }));
}

// Keeps the drawing outside the step, as the workspace does, and can close and open the step.
function Workspace() {
  const [scene, setScene] = useState(() => createEmptyScene());
  const [isOpen, setIsOpen] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(!isOpen)}>
        Close or open the step
      </button>
      {isOpen && <DrawStep scene={scene} onSceneChange={setScene} />}
    </>
  );
}

describe('DrawStep', () => {
  it('shows the canvas editor with the given drawing', () => {
    render(<DrawStep scene={createEmptyScene()} onSceneChange={() => {}} />);

    expect(screen.getByRole('region', { name: 'Canvas editor' })).toBeTruthy();
    expect(screen.getByTestId('canvas-stage')).toBeTruthy();
    expect(layerRows()).toHaveLength(1);
  });

  it('reports each change with the new drawing', () => {
    const scene = createEmptyScene();
    const onSceneChange = vi.fn();
    render(<DrawStep scene={scene} onSceneChange={onSceneChange} />);

    addLayer();

    expect(onSceneChange).toHaveBeenCalledTimes(1);
    const [newScene] = onSceneChange.mock.calls[0];
    expect(newScene.layers).toHaveLength(2);
    expect(newScene.layers[0]).toBe(scene.layers[0]);
  });

  it('shows the same drawing when the step is opened again, with a new undo history', () => {
    render(<Workspace />);
    const toggle = screen.getByRole('button', { name: 'Close or open the step' });
    addLayer();
    expect(layerRows()).toHaveLength(2);

    fireEvent.click(toggle);
    expect(screen.queryByRole('region', { name: 'Canvas editor' })).toBeNull();
    fireEvent.click(toggle);

    expect(layerRows()).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(layerRows()).toHaveLength(2);
  });
});
