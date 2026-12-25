// The brush tool (Task 6.9): pure functions that build one stroke, independent of React and Konva.
//
// A stroke is a scene shape in the Toonverse scene format (docs/data-model.md, Task 6.3). While it
// is being drawn it is only a draft: CanvasStage keeps it in its own state, and it reaches the
// scene and the undo/redo history once, when it is finished.
//
// Nothing here changes a stroke it is given: a change returns a new stroke with a new points list.
// Points are kept exactly as the pointer reports them; Task 6.19 rounds them when saving.

// Starts a stroke at a point { x, y } with the brush settings of that moment, so changing a setting
// while drawing affects only the next stroke.
export function startBrushStroke(point, { color, size, opacity }) {
  return {
    type: 'stroke',
    id: crypto.randomUUID(),
    tool: 'brush',
    color,
    size,
    opacity,
    points: [point.x, point.y],
  };
}

// Adds a point at the end. A point equal to the last one adds nothing, so the same stroke returns.
export function addStrokePoint(stroke, point) {
  const { points } = stroke;
  if (points[points.length - 2] === point.x && points[points.length - 1] === point.y) {
    return stroke;
  }
  return { ...stroke, points: [...points, point.x, point.y] };
}

// The stroke to put in the scene. A tap has a single point; it is stored twice ([x, y, x, y]), so
// every finished stroke is a line with a start and an end.
export function finishStroke(stroke) {
  const { points } = stroke;
  return points.length === 2 ? { ...stroke, points: [...points, ...points] } : stroke;
}
