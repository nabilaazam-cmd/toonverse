import CanvasEditor from './CanvasEditor.jsx';

// The Draw step of the episode workspace (Task 6.21, wireframe 06): the canvas editor for one drawing.
//
// The workspace keeps the drawing, so it is still there after visiting another step:
//   scene:         the drawing, in the Toonverse scene format (docs/data-model.md).
//   onSceneChange: called with the new scene after every change.
// The undo history, the chosen tool and the zoom belong to the editor, so they start afresh each time the
// step opens.
export default function DrawStep({ scene, onSceneChange }) {
  return (
    <div className="mt-4">
      <CanvasEditor scene={scene} onChange={onSceneChange} />
    </div>
  );
}
