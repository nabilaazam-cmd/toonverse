import CanvasStage from './CanvasStage.jsx';

// The canvas editor (Task 6.4): the drawing area for one panel.
//
// It is controlled by its parent, so the same editor can later run once per panel:
//   scene:    the panel's drawing, in the Toonverse scene format (docs/data-model.md, Task 6.3).
//   onChange: called with the new scene after every change.
// Nothing changes the scene yet, so onChange is not called. The scene reducer (6.5), undo/redo
// history (6.6) and the useCanvasEditor hook (6.7) add the changes; the toolbar, colour picker and
// layers panel (6.10–6.13) go in components/. Task 6.21 puts the editor in the Draw step.
export default function CanvasEditor({ scene, onChange }) {
  return (
    <section aria-label="Canvas editor" className="overflow-auto">
      <CanvasStage scene={scene} onChange={onChange} />
    </section>
  );
}
