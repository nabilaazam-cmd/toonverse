import Konva from 'konva';
import { memo, useRef, useState } from 'react';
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
// The stage can be a few pixels larger than the viewing area, so that the browser never has to stretch
// the picture (6.18, see alignedSize). The element around it keeps the area's size and cuts them off.
// Each press first moves that element to a whole screen pixel, where the browser really draws the
// canvas (6.18, see moveToScreenPixel). So the ink is exactly under the pointer.
//
// Speed (6.20): every pointer move of a stroke, and every step of a zoom or pan, renders this component
// again. React skips the parts that did not change (memo): the layers that are not drawn on, and the
// finished strokes of the layer that is. This works because the scene reducer (6.5) keeps everything it
// does not change as the same objects. With 2,000 strokes on one layer, this is the difference between
// about 5 and 60 pictures per second (docs/testing/task-116-canvas-performance).
// The layers do not listen for the pointer: drawing, zooming and panning use the stage's own events. So
// Konva does not have to draw every stroke a second time, on a hidden canvas for finding what is under
// the pointer. A tool that selects shapes (Task 7.9) must turn listening on where it needs it.
// Layers are not cached as pictures: a sharp picture of a zoomed layer needs very much memory, and
// making it again at every zoom step stopped the page for up to 0.9 seconds.
//
// Known limitation: a layer's opacity is applied to each stroke and not to the layer as a whole. So on a
// semi-transparent layer strokes show through each other, and a full-strength eraser removes only a part.

// How each drawing tool starts its stroke.
const STROKE_STARTERS = { brush: startBrushStroke, eraser: startEraserStroke };

// How long the line is that draws a dot, in pixels. See linePoints.
const DOT_NUDGE = 0.01;

// The parts of a screen pixel the browser rounds positions to, and the distance too small to correct.
const LAYOUT_STEPS = 64;
const MIN_PIXEL_GAP = 0.02;

// The panel at 100% in the top left corner of the stage.
const PLAIN_VIEW = { scale: 1, x: 0, y: 0 };

// How far alignedSize looks for a better size, and the largest shift it accepts, in pixels.
const MAX_EXTRA_PIXELS = 40;
const MAX_SHIFT = 0.01;

// The width or height to give the stage: the first whole number from size up that needs a whole number
// of screen pixels. On a display scaled to 125%, 807 pixels need 1008.75 screen pixels. Konva's canvas
// then has 1008, and the browser stretches it back to 807, which moves a line at the right edge 0.6
// pixels away from the pointer. 808 pixels need exactly 1010, so nothing is stretched.
// The size stays a whole number, because Konva misreads the pointer's place in a stage of a broken size.
// If no size nearby is good enough, the best one is used.
function alignedSize(size) {
  const ratio = Konva.pixelRatio;
  let best = size;
  let bestShift = Infinity;
  for (let candidate = size; candidate <= size + MAX_EXTRA_PIXELS; candidate += 1) {
    // Konva rounds the canvas down in the same way.
    const shift = candidate - Math.floor(candidate * ratio) / ratio;
    if (shift <= MAX_SHIFT) {
      return candidate;
    }
    if (shift < bestShift) {
      best = candidate;
      bestShift = shift;
    }
  }
  return best;
}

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
// are all the same (a tap) is drawn as a very short line around the point, and its round caps make it a
// dot. Only the drawing changes; the stroke in the scene keeps its real points.
function linePoints(points) {
  const [x, y] = points;
  const isDot = points.every((value, index) => value === (index % 2 === 0 ? x : y));
  return isDot ? [x - DOT_NUDGE / 2, y, x + DOT_NUDGE / 2, y] : points;
}

// Moves an element by at most half a screen pixel, so that it starts on a whole one. The browser draws
// a canvas only on whole screen pixels, but tells Konva its exact place. In between, every line would
// be drawn up to half a pixel away from the pointer.
// The move is always counted from the element's own place, so that moves never add up when the page
// changes between two strokes.
// The element has position: relative. React does not know its left and top, so it leaves them alone.
function moveToScreenPixel(element) {
  const ratio = window.devicePixelRatio;
  const place = element.getBoundingClientRect();
  for (const side of ['left', 'top']) {
    const position = place[side] * ratio;
    const moved = (parseFloat(element.style[side]) || 0) * ratio;
    const isOnPixel = Math.abs(Math.round(position) - position) < MIN_PIXEL_GAP;
    if (!isOnPixel || Math.abs(moved) > 0.5 + MIN_PIXEL_GAP) {
      const ownPosition = position - moved;
      const steps = Math.round((Math.round(ownPosition) - ownPosition) * LAYOUT_STEPS);
      // The browser drops what is smaller than a step, so a quarter step more keeps the last one.
      element.style[side] = `${(steps + Math.sign(steps) / 4) / LAYOUT_STEPS / ratio}px`;
    }
  }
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

// The finished strokes of one layer. They stay as they are while a new stroke is drawn on that layer.
const FinishedStrokes = memo(function FinishedStrokes({ shapes }) {
  return shapes
    .filter((shape) => shape.type === 'stroke' && hasValidPoints(shape.points))
    .map((stroke) => <StrokeLine key={stroke.id} stroke={stroke} />);
});

// One layer of the scene. draftStroke is the stroke being drawn on it, or null. It must be on the same
// Konva layer as the finished strokes, because the eraser only erases within its own layer.
const SceneLayer = memo(function SceneLayer({ layer, width, height, draftStroke }) {
  return (
    <Layer
      id={layer.id}
      opacity={layer.opacity}
      listening={false}
      clipX={0}
      clipY={0}
      clipWidth={width}
      clipHeight={height}
    >
      <FinishedStrokes shapes={layer.shapes} />
      {draftStroke && <StrokeLine key={draftStroke.id} stroke={draftStroke} />}
    </Layer>
  );
});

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
      // The capture phase comes before Konva reads the pointer's place.
      onPointerDownCapture={(event) => moveToScreenPixel(event.currentTarget)}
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
        width={alignedSize(width)}
        height={alignedSize(height)}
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
            <SceneLayer
              key={layer.id}
              layer={layer}
              width={scene.width}
              height={scene.height}
              draftStroke={draft?.layerId === layer.id ? draft.stroke : null}
            />
          ))}
      </Stage>
    </div>
  );
}
