import { useState } from 'react';
import CanvasStage from './CanvasStage.jsx';
import Toolbar from './components/Toolbar.jsx';
import { addShape } from './state/sceneReducer.js';
import useCanvasEditor from './useCanvasEditor.js';
import { addRecentColor } from './utils/colors.js';

// The canvas editor (Task 6.4): the drawing area for one panel.
//
// It is controlled by its parent, so the same editor can later run once per panel:
//   scene:    the panel's drawing, in the Toonverse scene format (docs/data-model.md, Task 6.3).
//   onChange: called with the new scene after every change.
// The useCanvasEditor hook (6.7) holds the scene, the undo/redo history, the active layer and the
// tool settings. The stage reports each finished brush stroke (6.9), which becomes one scene change
// and so one undo step. The toolbar (6.10) changes the tool and brush settings, which apply to the
// next stroke. Its colour picker (6.12) also shows the last colours used. The layers panel (6.13) goes
// in components/ and will use the same hook. Task 6.21 puts the editor in the Draw step.
//
// A colour counts as used when a brush stroke in it is finished, not when it is only chosen: dragging
// in the browser's colour input passes through many colours. The recent colours are kept here only
// while the editor is open. They are not part of the scene, so undo does not remove them.
//
// Only the stage scrolls when it is wider than the page; the toolbar stays in place and wraps.
export default function CanvasEditor({ scene, onChange }) {
  const editor = useCanvasEditor({ scene, onChange });
  const [recentColors, setRecentColors] = useState([]);

  function handleStrokeEnd(layerId, stroke) {
    editor.dispatch(addShape(layerId, stroke));
    if (stroke.tool === 'brush') {
      setRecentColors((previous) => addRecentColor(previous, stroke.color));
    }
  }

  return (
    <section aria-label="Canvas editor" className="flex min-w-0 flex-col gap-3">
      <Toolbar
        tool={editor.tool}
        onToolChange={editor.setTool}
        brushSize={editor.brushSize}
        onBrushSizeChange={editor.setBrushSize}
        brushOpacity={editor.brushOpacity}
        onBrushOpacityChange={editor.setBrushOpacity}
        brushColor={editor.brushColor}
        onBrushColorChange={editor.setBrushColor}
        recentColors={recentColors}
      />
      <div className="overflow-auto">
        <CanvasStage
          scene={editor.scene}
          activeLayerId={editor.activeLayerId}
          tool={editor.tool}
          brush={{ color: editor.brushColor, size: editor.brushSize, opacity: editor.brushOpacity }}
          onStrokeEnd={handleStrokeEnd}
        />
      </div>
    </section>
  );
}
