import { useState } from 'react';
import CanvasStage from './CanvasStage.jsx';
import LayersPanel from './components/LayersPanel.jsx';
import Toolbar from './components/Toolbar.jsx';
import ZoomControls from './components/ZoomControls.jsx';
import {
  addLayer,
  addShape,
  moveLayer,
  removeLayer,
  renameLayer,
  setLayerLock,
  setLayerVisibility,
} from './state/sceneReducer.js';
import { FREE_LIMITS } from '../premium/limits.js';
import useCanvasEditor from './useCanvasEditor.js';
import useKeyboardShortcuts, { useSpaceHeld } from './useKeyboardShortcuts.js';
import useZoomPan from './useZoomPan.js';
import { addRecentColor } from './utils/colors.js';

// The canvas editor (Task 6.4): the drawing area for one panel.
//
// It is controlled by its parent, so the same editor can later run once per panel:
//   scene:    the panel's drawing, in the Toonverse scene format (docs/data-model.md, Task 6.3).
//   onChange: called with the new scene after every change.
// The useCanvasEditor hook (6.7) holds the scene, the undo/redo history, the active layer and the
// tool settings. The stage reports each finished brush stroke (6.9), which becomes one scene change
// and so one undo step. The toolbar (6.10) changes the tool and brush settings, which apply to the
// next stroke. Its colour picker (6.12) also shows the last colours used. The layers panel (6.13)
// changes the layers, one undo step per change, and chooses the active one. Task 6.21 puts the editor
// in the Draw step.
//
// A colour counts as used when a brush stroke in it is finished, not when it is only chosen: dragging
// in the browser's colour input passes through many colours. The recent colours are kept here only
// while the editor is open. They are not part of the scene, so undo does not remove them.
//
// Undo and redo (6.15) are buttons in the toolbar and keyboard shortcuts. Both use the hook's history.
//
// The drawing is seen through a viewing area of a fixed height, as wide as there is room for. The mouse
// wheel and the buttons below it zoom inside that area (6.16); undo leaves the zoom alone. A zoom by wheel
// that is still going on stops when the pointer is pressed there, to draw or to pan (6.20).
//
// The hand tool, or holding Space over the viewing area, moves the drawing instead of drawing (6.17).
// Space never changes the chosen tool: the hand only takes its place until Space is released.
//
// The layers panel is beside the viewing area on wide screens and below it on narrow ones.
export default function CanvasEditor({ scene, onChange }) {
  const editor = useCanvasEditor({ scene, onChange });
  const { viewportRef, area, view, ...zoom } = useZoomPan({
    panelWidth: editor.scene.width,
    panelHeight: editor.scene.height,
  });
  const [recentColors, setRecentColors] = useState([]);
  // Task 11.6 replaces this with the user's real limit.
  const { maxLayers } = FREE_LIMITS;

  useKeyboardShortcuts({ onUndo: editor.undo, onRedo: editor.redo });

  const [isOverCanvas, setIsOverCanvas] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const isSpaceHeld = useSpaceHeld({ isOverCanvas, isDrawing });
  const tool = isSpaceHeld ? 'hand' : editor.tool;

  function handleStrokeEnd(layerId, stroke) {
    editor.dispatch(addShape(layerId, stroke));
    if (stroke.tool === 'brush') {
      setRecentColors((previous) => addRecentColor(previous, stroke.color));
    }
  }

  // A new layer goes on top and becomes the active one. At the layer limit (6.14) nothing happens: the
  // panel explains why. Undo and redo need no check, because they only bring back earlier scenes.
  function handleAddLayer() {
    if (editor.scene.layers.length >= maxLayers) {
      return;
    }
    const id = crypto.randomUUID();
    editor.dispatch(addLayer({ id }));
    editor.setActiveLayerId(id);
  }

  // Until a layer is chosen, the active layer is simply the top one, so moving that layer down would
  // make another layer active. Choosing it first keeps it active.
  function handleMoveLayer(layerId, direction) {
    editor.setActiveLayerId(editor.activeLayerId);
    editor.dispatch(moveLayer(layerId, direction));
  }

  // The panel deletes the active layer. The one below it becomes active, or the one above it when the
  // bottom layer is deleted.
  function handleDeleteLayer(layerId) {
    const { layers } = editor.scene;
    const index = layers.findIndex((layer) => layer.id === layerId);
    const nextActive = layers[index - 1] ?? layers[index + 1];
    editor.dispatch(removeLayer(layerId));
    editor.setActiveLayerId(nextActive.id);
  }

  return (
    <section aria-label="Canvas editor" className="flex min-w-0 flex-col gap-3">
      <Toolbar
        tool={tool}
        onToolChange={editor.setTool}
        brushSize={editor.brushSize}
        onBrushSizeChange={editor.setBrushSize}
        brushOpacity={editor.brushOpacity}
        onBrushOpacityChange={editor.setBrushOpacity}
        brushColor={editor.brushColor}
        onBrushColorChange={editor.setBrushColor}
        recentColors={recentColors}
        canUndo={editor.canUndo}
        onUndo={editor.undo}
        canRedo={editor.canRedo}
        onRedo={editor.redo}
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-col gap-3 lg:flex-1">
          <div
            ref={viewportRef}
            data-testid="canvas-viewport"
            // The capture phase comes before the stage starts a stroke or a pan.
            onPointerDownCapture={zoom.stopGlide}
            onPointerEnter={() => setIsOverCanvas(true)}
            onPointerLeave={() => setIsOverCanvas(false)}
            className="h-[70vh] min-h-80 overflow-hidden rounded-lg border border-[#EAD8CD] bg-[#F3E7DF]"
          >
            <CanvasStage
              scene={editor.scene}
              activeLayerId={editor.activeLayerId}
              tool={tool}
              brush={{
                color: editor.brushColor,
                size: editor.brushSize,
                opacity: editor.brushOpacity,
              }}
              onStrokeEnd={handleStrokeEnd}
              onDrawingChange={setIsDrawing}
              width={area.width}
              height={area.height}
              view={view}
              onWheelZoom={zoom.zoomByWheel}
              onPan={zoom.panTo}
            />
          </div>
          <ZoomControls
            scale={view.scale}
            canZoomIn={zoom.canZoomIn}
            canZoomOut={zoom.canZoomOut}
            onZoomIn={zoom.zoomIn}
            onZoomOut={zoom.zoomOut}
            onFit={zoom.fit}
          />
        </div>
        <LayersPanel
          layers={editor.scene.layers}
          activeLayerId={editor.activeLayerId}
          maxLayers={maxLayers}
          onSelect={editor.setActiveLayerId}
          onAdd={handleAddLayer}
          onRename={(layerId, name) => editor.dispatch(renameLayer(layerId, name))}
          onMove={handleMoveLayer}
          onVisibilityChange={(layerId, visible) =>
            editor.dispatch(setLayerVisibility(layerId, visible))
          }
          onLockChange={(layerId, locked) => editor.dispatch(setLayerLock(layerId, locked))}
          onDelete={handleDeleteLayer}
        />
      </div>
    </section>
  );
}
