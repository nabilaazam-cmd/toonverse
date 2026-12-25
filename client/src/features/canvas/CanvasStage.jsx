import { useRef, useState } from 'react';
import { Layer, Line, Stage } from 'react-konva';
import { addStrokePoint, finishStroke, startBrushStroke } from './tools/brush.js';
import { startEraserStroke } from './tools/eraser.js';

// The drawing surface of the canvas editor: a React-Konva stage the size of the scene (800 pixels
// wide, the panel's height), created by Task 6.4. Task 6.8 draws the scene on it, and Tasks 6.9 and
// 6.11 add drawing with the brush and the eraser.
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
// Zoom and pan (6.16–6.17) and performance tuning (6.20) come later.

// How each drawing tool starts its stroke.
const STROKE_STARTERS = { brush: startBrushStroke, eraser: startEraserStroke };

// How far a dot is stretched when it is drawn, in pixels. See linePoints.
const DOT_NUDGE = 0.01;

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
// takes the stage's own zoom and pan into account, so drawing stays correct when 6.16 adds them.
function pointerPoint(event) {
  const point = event.target.getStage()?.getRelativePointerPosition();
  return point && Number.isFinite(point.x) && Number.isFinite(point.y) ? point : null;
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
export default function CanvasStage({ scene, activeLayerId, tool, brush, onStrokeEnd }) {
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
    if (point) {
      updateDraft({ pointerId, layerId: activeLayerId, stroke: startStroke(point, brush) });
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
    if (canDrawOn(scene, current.layerId)) {
      onStrokeEnd?.(current.layerId, finishStroke(current.stroke));
    }
  }

  return (
    <div
      aria-label="Drawing canvas"
      className="inline-block touch-none border border-ink/20 bg-white"
      data-testid="canvas-stage"
    >
      <Stage
        width={scene.width}
        height={scene.height}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerLeave={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        {scene.layers
          .filter((layer) => layer.visible)
          .map((layer) => (
            <Layer key={layer.id} id={layer.id} opacity={layer.opacity}>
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
