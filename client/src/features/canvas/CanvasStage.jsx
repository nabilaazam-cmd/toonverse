import { Layer, Line, Stage } from 'react-konva';

// The drawing surface of the canvas editor: a React-Konva stage the size of the scene (800 pixels
// wide, the panel's height), created by Task 6.4. Task 6.8 draws the scene on it.
//
// - One Konva Layer per visible scene layer, in scene order (layers[0] at the bottom), with the
//   layer's opacity. Hidden layers are not drawn; locked layers are drawn normally (locking only
//   stops drawing input, Task 6.9).
// - Shapes are drawn in array order. A stroke becomes a Line: tension 0.5, round caps and joins,
//   and the eraser's 'destination-out' composite operation, which erases only within its own layer.
// - Not drawn yet: image shapes (reference images, Task 7.23), bubble and text shapes (Task 7.7),
//   and strokes whose points are not a valid list. They are skipped without an error.
// The drawing tools (6.9 onwards) add pointer input, and Task 6.20 tunes performance.

// Points are a flat list [x1, y1, x2, y2, ...] of numbers.
function hasValidPoints(points) {
  return (
    Array.isArray(points) &&
    points.length >= 2 &&
    points.length % 2 === 0 &&
    points.every((value) => typeof value === 'number' && Number.isFinite(value))
  );
}

function StrokeLine({ stroke }) {
  return (
    <Line
      id={stroke.id}
      points={stroke.points}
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

export default function CanvasStage({ scene }) {
  return (
    <div
      aria-label="Drawing canvas"
      className="inline-block border border-ink/20 bg-white"
      data-testid="canvas-stage"
    >
      <Stage width={scene.width} height={scene.height}>
        {scene.layers
          .filter((layer) => layer.visible)
          .map((layer) => (
            <Layer key={layer.id} id={layer.id} opacity={layer.opacity}>
              {layer.shapes
                .filter((shape) => shape.type === 'stroke' && hasValidPoints(shape.points))
                .map((stroke) => (
                  <StrokeLine key={stroke.id} stroke={stroke} />
                ))}
            </Layer>
          ))}
      </Stage>
    </div>
  );
}
