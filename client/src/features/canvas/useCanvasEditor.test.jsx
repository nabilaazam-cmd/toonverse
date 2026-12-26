import { StrictMode, useState } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import useCanvasEditor, { DEFAULT_TOOL_SETTINGS, EDITOR_TOOLS } from './useCanvasEditor.js';
import { addLayer, removeLayer, renameLayer, setLayerOpacity } from './state/sceneReducer.js';

// Task 6.7: the editor hook connects the scene reducer, the undo/redo history and the tool
// settings to React.

// Freezes an object and everything inside it, so any attempt to change the scene throws.
function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

function makeLayer(id, name) {
  return { id, name, visible: true, locked: false, opacity: 1, shapes: [] };
}

// A frozen scene in the 6.3 format with two layers, bottom to top.
function makeScene() {
  return deepFreeze({
    formatVersion: 1,
    width: 800,
    height: 1200,
    layers: [makeLayer('layer-a', 'Layer 1'), makeLayer('layer-b', 'Layer 2')],
  });
}

function renderEditor(scene = makeScene(), onChange = vi.fn()) {
  const view = renderHook((props) => useCanvasEditor(props), {
    initialProps: { scene, onChange },
  });
  return { ...view, onChange, scene };
}

// A parent that keeps the scene in its own state and passes every change back (an echo).
function ControlledEditor({ initialScene, onChange, children }) {
  const [scene, setScene] = useState(initialScene);
  const editor = useCanvasEditor({
    scene,
    onChange: (next) => {
      onChange(next);
      setScene(next);
    },
  });
  return children(editor, setScene);
}

describe('starting state', () => {
  it('starts from the given scene with nothing to undo and the default tool settings', () => {
    const { result, scene, onChange } = renderEditor();

    expect(result.current.scene).toBe(scene);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
    expect(result.current.activeLayerId).toBe('layer-b');
    expect(result.current.tool).toBe('brush');
    expect(result.current.brushSize).toBe(4);
    expect(result.current.brushOpacity).toBe(1);
    expect(result.current.brushColor).toBe('#111111');
    expect(DEFAULT_TOOL_SETTINGS).toEqual({
      tool: 'brush',
      brushSize: 4,
      brushOpacity: 1,
      brushColor: '#111111',
    });
    expect(EDITOR_TOOLS).toEqual(['brush', 'eraser', 'hand']);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('throws a TypeError when the first scene is not a scene object', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    for (const scene of [null, undefined, [], 'scene']) {
      expect(() => renderHook(() => useCanvasEditor({ scene, onChange: vi.fn() }))).toThrow(
        'createHistory needs a scene object',
      );
    }

    vi.restoreAllMocks();
  });
});

describe('actions', () => {
  it('calling an action updates the rendered scene', () => {
    const scene = makeScene();
    function LayerNames() {
      const editor = useCanvasEditor({ scene, onChange: () => {} });
      return (
        <div>
          <ul>
            {editor.scene.layers.map((layer) => (
              <li key={layer.id}>{layer.name}</li>
            ))}
          </ul>
          <button type="button" onClick={() => editor.dispatch(renameLayer('layer-b', 'Sky'))}>
            Rename
          </button>
          <button type="button" onClick={editor.undo}>
            Undo
          </button>
        </div>
      );
    }
    render(<LayerNames />);

    expect(screen.getByText('Layer 2')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
    expect(screen.getByText('Sky')).toBeTruthy();
    expect(screen.queryByText('Layer 2')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByText('Layer 2')).toBeTruthy();
  });

  it('dispatch records one undo step and calls onChange once with the new scene', () => {
    const { result, scene, onChange } = renderEditor();

    act(() => result.current.dispatch(renameLayer('layer-a', 'Ink')));

    expect(result.current.scene.layers[0].name).toBe('Ink');
    expect(result.current.scene).not.toBe(scene);
    expect(result.current.canUndo).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(result.current.scene);
  });

  it('an action that is refused or changes nothing does not call onChange or add a step', () => {
    const { result, scene, onChange } = renderEditor();

    act(() => {
      result.current.dispatch(renameLayer('missing', 'Ink'));
      result.current.dispatch(setLayerOpacity('layer-a', 1));
      result.current.dispatch({ type: 'unknownAction' });
      result.current.dispatch(undefined);
    });

    expect(result.current.scene).toBe(scene);
    expect(result.current.canUndo).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('undo and redo move through the history and call onChange once each', () => {
    const { result, scene, onChange } = renderEditor();

    act(() => result.current.dispatch(renameLayer('layer-a', 'Ink')));
    const renamed = result.current.scene;

    act(() => result.current.undo());
    expect(result.current.scene).toBe(scene);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(true);
    expect(onChange).toHaveBeenLastCalledWith(scene);

    act(() => result.current.redo());
    expect(result.current.scene).toBe(renamed);
    expect(result.current.canRedo).toBe(false);
    expect(onChange).toHaveBeenLastCalledWith(renamed);
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it('undo and redo with nothing to undo or redo do not call onChange', () => {
    const { result, scene, onChange } = renderEditor();

    act(() => {
      result.current.undo();
      result.current.redo();
    });

    expect(result.current.scene).toBe(scene);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('two actions in one handler build on each other', () => {
    const { result, onChange } = renderEditor();

    act(() => {
      result.current.dispatch(addLayer({ id: 'layer-c' }));
      result.current.dispatch(addLayer({ id: 'layer-d' }));
    });

    expect(result.current.scene.layers.map((layer) => layer.id)).toEqual([
      'layer-a',
      'layer-b',
      'layer-c',
      'layer-d',
    ]);
    expect(onChange).toHaveBeenCalledTimes(2);

    act(() => result.current.undo());
    expect(result.current.scene.layers).toHaveLength(3);
  });

  it('calls onChange once per change in StrictMode', () => {
    const onChange = vi.fn();
    const scene = makeScene();
    const { result } = renderHook(() => useCanvasEditor({ scene, onChange }), {
      wrapper: StrictMode,
    });

    act(() => result.current.dispatch(renameLayer('layer-a', 'Ink')));
    act(() => result.current.undo());

    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('works without an onChange callback', () => {
    const scene = makeScene();
    const { result } = renderHook(() => useCanvasEditor({ scene }));

    act(() => result.current.dispatch(renameLayer('layer-a', 'Ink')));

    expect(result.current.scene.layers[0].name).toBe('Ink');
  });

  it('never changes the scene it is given', () => {
    const { result, scene } = renderEditor();

    expect(() =>
      act(() => {
        result.current.dispatch(renameLayer('layer-a', 'Ink'));
        result.current.dispatch(addLayer({ id: 'layer-c' }));
        result.current.undo();
      }),
    ).not.toThrow();
    expect(scene.layers.map((layer) => layer.name)).toEqual(['Layer 1', 'Layer 2']);
  });
});

describe('scenes from the parent', () => {
  it('an echo of a scene the hook produced does not reset the history', () => {
    const onChange = vi.fn();
    let editor;
    render(
      <ControlledEditor initialScene={makeScene()} onChange={onChange}>
        {(current) => {
          editor = current;
          return null;
        }}
      </ControlledEditor>,
    );

    act(() => editor.dispatch(renameLayer('layer-a', 'Ink')));
    act(() => editor.dispatch(renameLayer('layer-a', 'Paint')));

    expect(editor.scene.layers[0].name).toBe('Paint');
    expect(editor.canUndo).toBe(true);

    act(() => editor.undo());
    expect(editor.scene.layers[0].name).toBe('Ink');
    expect(editor.canUndo).toBe(true);
    expect(editor.canRedo).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it('a parent passing back an older scene the history holds does not reset it', () => {
    const { result, rerender, scene, onChange } = renderEditor();

    act(() => result.current.dispatch(renameLayer('layer-a', 'Ink')));
    rerender({ scene, onChange });

    expect(result.current.canUndo).toBe(true);
    expect(result.current.scene.layers[0].name).toBe('Ink');
  });

  it('a different scene from the parent starts a fresh history without calling onChange', () => {
    const { result, rerender, onChange } = renderEditor();

    act(() => result.current.dispatch(renameLayer('layer-a', 'Ink')));
    act(() => result.current.undo());
    onChange.mockClear();

    const loaded = makeScene();
    rerender({ scene: loaded, onChange });

    expect(result.current.scene).toBe(loaded);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
    expect(onChange).not.toHaveBeenCalled();

    act(() => result.current.dispatch(renameLayer('layer-b', 'Sky')));
    act(() => result.current.undo());
    expect(result.current.scene).toBe(loaded);
  });

  it('an invalid scene from the parent is ignored', () => {
    const { result, rerender, onChange } = renderEditor();

    act(() => result.current.dispatch(renameLayer('layer-a', 'Ink')));
    const renamed = result.current.scene;

    for (const scene of [null, undefined, [], 'scene']) {
      rerender({ scene, onChange });
      expect(result.current.scene).toBe(renamed);
      expect(result.current.canUndo).toBe(true);
    }
  });
});

describe('active layer', () => {
  it('starts on the top layer and can be changed to an existing layer', () => {
    const { result } = renderEditor();

    act(() => result.current.setActiveLayerId('layer-a'));
    expect(result.current.activeLayerId).toBe('layer-a');

    act(() => result.current.setActiveLayerId('missing'));
    expect(result.current.activeLayerId).toBe('layer-a');
  });

  it('falls back to the top layer when the active layer is removed', () => {
    const { result } = renderEditor();

    act(() => result.current.setActiveLayerId('layer-a'));
    act(() => result.current.dispatch(removeLayer('layer-a')));

    expect(result.current.activeLayerId).toBe('layer-b');
  });

  it('falls back to the top layer when an undo removes the active layer', () => {
    const { result } = renderEditor();

    act(() => result.current.dispatch(addLayer({ id: 'layer-c' })));
    act(() => result.current.setActiveLayerId('layer-c'));
    expect(result.current.activeLayerId).toBe('layer-c');

    act(() => result.current.undo());
    expect(result.current.activeLayerId).toBe('layer-b');

    act(() => result.current.redo());
    expect(result.current.activeLayerId).toBe('layer-c');
  });

  it('is not part of the scene or the history', () => {
    const { result, scene, onChange } = renderEditor();

    act(() => result.current.setActiveLayerId('layer-a'));

    expect(result.current.scene).toBe(scene);
    expect(result.current.canUndo).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('tool settings', () => {
  it('accepts the brush, the eraser and the hand, and ignores other tools', () => {
    const { result } = renderEditor();

    act(() => result.current.setTool('eraser'));
    expect(result.current.tool).toBe('eraser');

    for (const tool of ['pencil', '', null, undefined, 1]) {
      act(() => result.current.setTool(tool));
      expect(result.current.tool).toBe('eraser');
    }

    act(() => result.current.setTool('hand'));
    expect(result.current.tool).toBe('hand');

    act(() => result.current.setTool('brush'));
    expect(result.current.tool).toBe('brush');
  });

  it('clamps the brush size to 1–100 and ignores values that are not finite numbers', () => {
    const { result } = renderEditor();

    act(() => result.current.setBrushSize(25));
    expect(result.current.brushSize).toBe(25);
    act(() => result.current.setBrushSize(0));
    expect(result.current.brushSize).toBe(1);
    act(() => result.current.setBrushSize(500));
    expect(result.current.brushSize).toBe(100);

    for (const size of [NaN, Infinity, -Infinity, '5', null, undefined]) {
      act(() => result.current.setBrushSize(size));
      expect(result.current.brushSize).toBe(100);
    }
  });

  it('clamps the brush opacity to 0–1 and ignores values that are not finite numbers', () => {
    const { result } = renderEditor();

    act(() => result.current.setBrushOpacity(0.4));
    expect(result.current.brushOpacity).toBe(0.4);
    act(() => result.current.setBrushOpacity(-1));
    expect(result.current.brushOpacity).toBe(0);
    act(() => result.current.setBrushOpacity(3));
    expect(result.current.brushOpacity).toBe(1);

    for (const opacity of [NaN, Infinity, -Infinity, '0.5', null, undefined]) {
      act(() => result.current.setBrushOpacity(opacity));
      expect(result.current.brushOpacity).toBe(1);
    }
  });

  it('accepts #RRGGBB colours and ignores anything else', () => {
    const { result } = renderEditor();

    act(() => result.current.setBrushColor('#Ff8800'));
    expect(result.current.brushColor).toBe('#Ff8800');

    for (const color of ['#fff', 'red', '#12345G', '#1234567', '', null, 0x112233]) {
      act(() => result.current.setBrushColor(color));
      expect(result.current.brushColor).toBe('#Ff8800');
    }
  });

  it('never enters the scene or the history and never calls onChange', () => {
    const { result, scene, onChange } = renderEditor();

    act(() => {
      result.current.setTool('eraser');
      result.current.setBrushSize(30);
      result.current.setBrushOpacity(0.5);
      result.current.setBrushColor('#00aa00');
    });

    expect(result.current.scene).toBe(scene);
    expect(result.current.canUndo).toBe(false);
    expect(onChange).not.toHaveBeenCalled();

    act(() => result.current.dispatch(renameLayer('layer-a', 'Ink')));
    act(() => result.current.undo());

    expect(result.current.tool).toBe('eraser');
    expect(result.current.brushSize).toBe(30);
    expect(result.current.brushOpacity).toBe(0.5);
    expect(result.current.brushColor).toBe('#00aa00');
  });
});
