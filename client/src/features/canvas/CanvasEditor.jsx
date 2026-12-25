import CanvasStage from './CanvasStage.jsx';
import Toolbar from './components/Toolbar.jsx';
import { addShape } from './state/sceneReducer.js';
import useCanvasEditor from './useCanvasEditor.js';

// The canvas editor (Task 6.4): the drawing area for one panel.
//
// It is controlled by its parent, so the same editor can later run once per panel:
//   scene:    the panel's drawing, in the Toonverse scene format (docs/data-model.md, Task 6.3).
//   onChange: called with the new scene after every change.
// The useCanvasEditor hook (6.7) holds the scene, the undo/redo history, the active layer and the
// tool settings. The stage reports each finished brush stroke (6.9), which becomes one scene change
// and so one undo step. The toolbar (6.10) changes the tool and brush settings, which apply to the
// next stroke. The colour picker and layers panel (6.12–6.13) go in components/ and will use the same
// hook. Task 6.21 puts the editor in the Draw step.
//
// Only the stage scrolls when it is wider than the page; the toolbar stays in place and wraps.
export default function CanvasEditor({ scene, onChange }) {
  const editor = useCanvasEditor({ scene, onChange });

  return (
    <section aria-label="Canvas editor" className="flex min-w-0 flex-col gap-3">
      <Toolbar
        tool={editor.tool}
        onToolChange={editor.setTool}
        brushSize={editor.brushSize}
        onBrushSizeChange={editor.setBrushSize}
        brushOpacity={editor.brushOpacity}
        onBrushOpacityChange={editor.setBrushOpacity}
      />
      <div className="overflow-auto">
        <CanvasStage
          scene={editor.scene}
          activeLayerId={editor.activeLayerId}
          tool={editor.tool}
          brush={{ color: editor.brushColor, size: editor.brushSize, opacity: editor.brushOpacity }}
          onStrokeEnd={(layerId, stroke) => editor.dispatch(addShape(layerId, stroke))}
        />
      </div>
    </section>
  );
}
