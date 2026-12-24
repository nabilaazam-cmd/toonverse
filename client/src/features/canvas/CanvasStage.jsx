import { Stage } from 'react-konva';

// The drawing surface of the canvas editor (Task 6.4): a React-Konva stage the size of the
// scene (800 pixels wide, the panel's height). For now it is empty. Task 6.8 draws the scene's
// layers and shapes on it, and the drawing tools (6.9 onwards) handle pointer input here.
export default function CanvasStage({ scene }) {
  return (
    <div
      aria-label="Drawing canvas"
      className="inline-block border border-ink/20 bg-white"
      data-testid="canvas-stage"
    >
      <Stage width={scene.width} height={scene.height} />
    </div>
  );
}
