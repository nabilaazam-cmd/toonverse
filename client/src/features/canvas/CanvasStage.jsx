import { useRef, useState } from 'react';
import { Layer, Line, Stage } from 'react-konva';
import { addStrokePoint, finishStroke, startBrushStroke } from './tools/brush.js';
import { startEraserStroke } from './tools/eraser.js';

// The drawing surface of the canvas editor: a React-Konva stage, created by Task 6.4. Task 6.8 draws
// the scene on it, and Tasks 6.9 and 6.11 add drawing with the brush and the eraser.
//
// The stage fills the editor's viewing area (6.16). The panel (800 pixels wide, the panel's height)
// lies somewhere in it, at the scale and position of the view. The white panel itself is an ordinary
// element behind the stage, because a Konva layer for it would cost one more canvas.
//
// - One Konva Layer per visible scene layer, in scene order (layers[0] at the bottom), with the
//   layer's opacity. Hidden layers are not drawn; locked layers are drawn normally (locking only
//   stops drawing input).
// - Shapes are drawn in array order. A stroke becomes a Line: tension 0.5, round caps and joins,
//   and the eraser's 'destination-out' composite operation, which erases only within its own layer.
// - Not drawn yet: image shapes (reference images, Task 7.23), bubble and text shapes (Task 7.7),
//   and strokes whose points are not a valid list. They are skipped without an error.
//
// Drawing (Tasks 6.9 and 6.11):
// - Pointer down starts a draft stroke on the active layer, pointer move adds points, and pointer
//   up, leave or cancel finishes it with one call to onStrokeEnd(layerId, stroke). The draft lives
//   only in this component; it is never in the scene or the undo/redo history.
// - Only the main button (or a pen or finger) draws, one pointer at a time.
// - The brush and the eraser work the same way; only the start of the stroke differs. A stroke keeps
//   the tool it started with. Any other tool draws nothing.
// - A locked, hidden or missing layer ignores input. This is checked again at the end, and the
//   stroke is dropped if its layer has become locked, hidden or removed.
// - A stroke starts inside the panel. It may go over the edge and come back, but every layer is
//   clipped to the panel, so nothing outside it is ever shown.
//
// The wheel zooms (6.16) and never scrolls the page. During a stroke or a pan it does nothing.
//
// Panning (6.17): with the hand tool, Konva's own dragging moves the stage. Every move is reported with
// onPan, so that the view, and with it the white panel behind the stage, moves along. A drag goes on
// outside the viewing area, and stops when the button is released or the tool is no longer the hand.
//
// Performance tuning (6.20) comes later.

// How each drawing tool starts its stroke.
const STROKE_STARTERS = { brush: startBrushStroke, eraser: startEraserStroke };

// How far a dot is stretched when it is drawn, in pixels. See linePoints.
const DOT_NUDGE = 0.01;

// The panel at 100% in the top left corner of the stage.
const PLAIN_VIEW = { scale: 1, x: 0, y: 0 };

// Points are a flat list [x1, y1, x2, y2, ...] of numbers.
function hasValidPoints(points) {
  return (
    Array.isArray(points) &&
    points.length >= 2 &&
    points.length % 2 === 0 &&
    points.every((value) => typeof value === 'number' && Number.isFinite(value))
  );
}

// The points to draw. Browsers paint nothing for a line without length, so a stroke whose points
// are all the same (a tap) is drawn a hair longer, and its round caps make it a dot. Only the
// drawing changes; the stroke in the scene keeps its real points.
function linePoints(points) {
  const [x, y] = points;
  const isDot = points.every((value, index) => value === (index % 2 === 0 ? x : y));
  return isDot ? [x, y, x + DOT_NUDGE, y] : points;
}

function canDrawOn(scene, layerId) {
  const layer = scene.layers.find((candidate) => candidate.id === layerId);
  return Boolean(layer && layer.visible && !layer.locked);
}

// Where the pointer is on the drawing, or null when Konva does not know. The relative position
// takes the stage's own scale and position into account, so it is a point of the panel at any zoom.
function pointerPoint(event) {
  const point = event.target.getStage()?.getRelativePointerPosition();
  return point && Number.isFinite(point.x) && Number.isFinite(point.y) ? point : null;
}

function isOnPanel(scene, point) {
  return point.x >= 0 && point.x <= scene.width && point.y >= 0 && point.y <= scene.height;
}

function StrokeLine({ stroke }) {
  return (
    <Line
      id={stroke.id}
      points={linePoints(stroke.points)}
      stroke={stroke.color}
      strokeWidth={stroke.size}
      opacity={stroke.opacity}
      tension={0.5}
      lineCap="round"
      lineJoin="round"
      globalCompositeOperation={stroke.tool === 'eraser' ? 'destination-out' : 'source-over'}
    />
  );
}

// brush is { color, size, opacity }, read when a stroke starts. The eraser uses the same settings.
// width and height are the viewing area's size, and view is { scale, x, y } (useZoomPan.js).
// onWheelZoom(point, wheelEvent) gets the pointer's place in the viewing area, and onPan({ x, y }) the
// panel's new place in it. onDrawingChange(isDrawing) is called when a stroke starts and when it ends.
export default function CanvasStage({
  scene,
  activeLayerId,
  tool,
  brush,
  onStrokeEnd,
  onDrawingChange,
  width = scene.width,
  height = scene.height,
  view = PLAIN_VIEW,
  onWheelZoom,
  onPan,
}) {
  const canPan = tool === 'hand';
  // The stroke being drawn: { pointerId, layerId, stroke }, or null. The state draws it; the ref
  // gives the event handlers the latest value, because several events can arrive before a render.
  const [draft, setDraft] = useState(null);
  const draftRef = useRef(null);

  function updateDraft(nextDraft) {
    draftRef.current = nextDraft;
    setDraft(nextDraft);
  }

  function handlePointerDown(event) {
    const { button, pointerId } = event.evt;
    const startStroke = STROKE_STARTERS[tool];
    if (draftRef.current || !startStroke || button !== 0 || !canDrawOn(scene, activeLayerId)) {
      return;
    }
    const point = pointerPoint(event);
    if (point && isOnPanel(scene, point)) {
      updateDraft({ pointerId, layerId: activeLayerId, stroke: startStroke(point, brush) });
      onDrawingChange?.(true);
    }
  }

  function handlePointerMove(event) {
    const current = draftRef.current;
    if (!current || current.pointerId !== event.evt.pointerId) {
      return;
    }
    const point = pointerPoint(event);
    if (point) {
      updateDraft({ ...current, stroke: addStrokePoint(current.stroke, point) });
    }
  }

  // Runs for pointer up, leave and cancel. One stroke can get more than one of them (a finger
  // lifting sends up and then leave), so the draft is cleared first and later ones find nothing.
  // The event's own position is not used: for leave and cancel it can be outside the drawing.
  function handlePointerEnd(event) {
    const current = draftRef.current;
    if (!current || current.pointerId !== event.evt.pointerId) {
      return;
    }
    updateDraft(null);
    onDrawingChange?.(false);
    if (canDrawOn(scene, current.layerId)) {
      onStrokeEnd?.(current.layerId, finishStroke(current.stroke));
    }
  }

  function handleWheel(event) {
    event.evt.preventDefault();
    const point = event.target.getStage()?.getPointerPosition();
    // Konva remembers where a drag started, so zooming before it ends would make the view jump.
    const isPanning = canPan && (event.evt.buttons & 1) === 1;
    if (point && !draftRef.current && !isPanning) {
      onWheelZoom?.(point, event.evt);
    }
  }

  // Konva also drags with the middle button. Only the main button pans; a finger has no button.
  function handleDragStart(event) {
    if (event.evt.button) {
      event.target.stopDrag();
    }
  }

  return (
    <div
      aria-label="Drawing canvas"
      className={`relative touch-none overflow-hidden ${canPan ? 'cursor-grab select-none active:cursor-grabbing' : ''}`}
      data-testid="canvas-stage"
      style={{ width, height }}
    >
      <div
        aria-hidden="true"
        className="absolute bg-white ring-1 ring-ink/20"
        data-testid="canvas-panel"
        style={{
          left: view.x,
          top: view.y,
          width: scene.width * view.scale,
          height: scene.height * view.scale,
        }}
      />
      <Stage
        width={width}
        height={height}
        x={view.x}
        y={view.y}
        scaleX={view.scale}
        scaleY={view.scale}
        draggable={canPan}
        onDragStart={handleDragStart}
        onDragMove={(event) => onPan?.(event.target.position())}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerLeave={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        {scene.layers
          .filter((layer) => layer.visible)
          .map((layer) => (
            <Layer
              key={layer.id}
              id={layer.id}
              opacity={layer.opacity}
              clipX={0}
              clipY={0}
              clipWidth={scene.width}
              clipHeight={scene.height}
            >
              {layer.shapes
                .filter((shape) => shape.type === 'stroke' && hasValidPoints(shape.points))
                .map((stroke) => (
                  <StrokeLine key={stroke.id} stroke={stroke} />
                ))}
              {draft?.layerId === layer.id && (
                <StrokeLine key={draft.stroke.id} stroke={draft.stroke} />
              )}
            </Layer>
          ))}
      </Stage>
    </div>
  );
}
