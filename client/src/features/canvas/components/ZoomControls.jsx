import { useId } from 'react';
import { toPercent } from '../useZoomPan.js';

// The zoom buttons below the drawing (Task 6.16): minus, the current percentage, plus and Fit.
// The useZoomPan hook does the zooming; this only shows the zoom and reports clicks.

const BUTTON =
  'rounded border border-[#EAD8CD] bg-white px-4 py-2 text-sm font-semibold text-[#33241D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#33241D]';

// At a limit the button is marked with aria-disabled instead of disabled, like undo and redo, so it
// keeps the keyboard focus.
function StepButton({ label, sign, available, onClick }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-disabled={!available || undefined}
      onClick={available ? onClick : undefined}
      className={`${BUTTON} ${available ? 'hover:bg-[#FBE5D8]' : 'cursor-not-allowed opacity-50'}`}
    >
      {sign}
    </button>
  );
}

export default function ZoomControls({ scale, canZoomIn, canZoomOut, onZoomIn, onZoomOut, onFit }) {
  const labelId = useId();
  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className="flex flex-wrap items-center gap-2 text-sm text-[#33241D]"
    >
      <span id={labelId} className="font-medium">
        Zoom
      </span>
      <StepButton label="Zoom out" sign="−" available={canZoomOut} onClick={onZoomOut} />
      <span aria-live="polite" className="w-12 text-center tabular-nums">
        {toPercent(scale)}%
      </span>
      <StepButton label="Zoom in" sign="+" available={canZoomIn} onClick={onZoomIn} />
      <button
        type="button"
        title="Show the whole panel"
        onClick={onFit}
        className={`${BUTTON} hover:bg-[#FBE5D8]`}
      >
        Fit
      </button>
    </div>
  );
}
