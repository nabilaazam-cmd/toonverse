import { startBrushStroke } from './brush.js';

// The eraser tool (Task 6.11): starts an eraser stroke, independent of React and Konva.
//
// An eraser stroke is an ordinary scene stroke with tool: 'eraser'. It goes on top of the layer's
// other strokes and never changes them; CanvasStage draws it with 'destination-out', which removes
// what is under it on the same layer only. Undoing it brings the drawing back.
//
// It uses the brush's size and opacity: at less than full opacity it erases only partly. It also
// keeps the current brush colour, because every stroke in the scene format has one; drawing
// ignores it. The brush's addStrokePoint and finishStroke work for eraser strokes too.
export function startEraserStroke(point, settings) {
  return { ...startBrushStroke(point, settings), tool: 'eraser' };
}
