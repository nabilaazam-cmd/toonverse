import { useId } from 'react';
import { MAX_BRUSH_SIZE, MIN_BRUSH_SIZE } from '../useCanvasEditor.js';
import ColorPicker from './ColorPicker.jsx';

// The canvas editor's toolbar (Task 6.10): the tool buttons and the brush settings.
//
// It only shows the values it is given and reports changes; the useCanvasEditor hook (6.7) keeps
// them. A change applies to the next stroke, because a stroke copies the settings when it starts.
//
// Opacity is 0 to 1 in the editor and a whole percentage here. The slider starts at 1%, because a
// stroke at 0% would be invisible.
//
// The brush and the eraser (6.11) share the size and opacity. The colour picker (6.12) is for the
// brush; choosing a colour does not change the tool. The undo and redo buttons (6.15) are at the end.
// The hand (6.17) moves the view instead of drawing. The editor also shows it as selected while Space
// is held down. The bar wraps onto more rows when there is little room.

const TOOLS = [
  { id: 'brush', label: 'Brush' },
  { id: 'eraser', label: 'Eraser' },
  { id: 'hand', label: 'Hand', title: 'Hand (hold Space over the drawing)' },
];

const MIN_OPACITY_PERCENT = 1;
const MAX_OPACITY_PERCENT = 100;

// The coral and peach colours of the Discover page. The text on coral and the focus outline are
// dark brown, because white on this coral is hard to read.
const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#33241D]';
const TOOL_BUTTON = `rounded border px-4 py-2 text-sm font-semibold text-[#33241D] ${FOCUS}`;
const TOOL_SELECTED = 'border-[#33241D] bg-[#EF6C4A]';
const TOOL_NOT_SELECTED = 'border-[#EAD8CD] bg-white hover:bg-[#FBE5D8]';
const HISTORY_UNAVAILABLE = 'cursor-not-allowed border-[#EAD8CD] bg-white opacity-50';

// A labelled slider with its value beside it. Screen readers get the same value, with its unit,
// from aria-valuetext, so the visible copy is hidden from them.
function SettingSlider({ label, value, valueText, min, max, onChange }) {
  const id = useId();
  return (
    <div className="flex items-center gap-2 text-sm text-[#33241D]">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        aria-valuetext={valueText}
        onChange={(event) => onChange(Number(event.target.value))}
        className={`w-32 cursor-pointer rounded accent-[#D95B3B] ${FOCUS}`}
      />
      <span aria-hidden="true" className="w-12 tabular-nums">
        {valueText}
      </span>
    </div>
  );
}

// Undo or redo. The keys themselves are handled in useKeyboardShortcuts.js.
//
// With nothing to undo or redo, the button is marked with aria-disabled instead of disabled, like the
// buttons of the layers panel: a browser takes focus away from a disabled button, which would happen
// after every last undo.
function HistoryButton({ label, shortcut, ariaShortcut, available, onClick }) {
  return (
    <button
      type="button"
      title={`${label} (${shortcut})`}
      aria-keyshortcuts={ariaShortcut}
      aria-disabled={!available || undefined}
      onClick={available ? onClick : undefined}
      className={`${TOOL_BUTTON} ${available ? TOOL_NOT_SELECTED : HISTORY_UNAVAILABLE}`}
    >
      {label}
    </button>
  );
}

export default function Toolbar({
  tool,
  onToolChange,
  brushSize,
  onBrushSizeChange,
  brushOpacity,
  onBrushOpacityChange,
  brushColor,
  onBrushColorChange,
  recentColors,
  canUndo,
  onUndo,
  canRedo,
  onRedo,
}) {
  const opacityPercent = Math.round(brushOpacity * 100);

  return (
    <div
      role="group"
      aria-label="Drawing tools"
      className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border border-[#EAD8CD] bg-[#FFFAF6] px-4 py-3"
    >
      {TOOLS.map(({ id, label, title }) => (
        <button
          key={id}
          type="button"
          title={title}
          aria-pressed={tool === id}
          onClick={() => onToolChange(id)}
          className={`${TOOL_BUTTON} ${tool === id ? TOOL_SELECTED : TOOL_NOT_SELECTED}`}
        >
          {label}
        </button>
      ))}
      <SettingSlider
        label="Size"
        value={brushSize}
        valueText={`${brushSize} px`}
        min={MIN_BRUSH_SIZE}
        max={MAX_BRUSH_SIZE}
        onChange={onBrushSizeChange}
      />
      <SettingSlider
        label="Opacity"
        value={opacityPercent}
        valueText={`${opacityPercent}%`}
        min={MIN_OPACITY_PERCENT}
        max={MAX_OPACITY_PERCENT}
        onChange={(percent) => onBrushOpacityChange(percent / 100)}
      />
      <ColorPicker
        color={brushColor}
        onColorChange={onBrushColorChange}
        recentColors={recentColors}
      />
      <div role="group" aria-label="History" className="flex gap-2">
        <HistoryButton
          label="Undo"
          shortcut="Ctrl+Z"
          ariaShortcut="Control+Z"
          available={canUndo}
          onClick={onUndo}
        />
        <HistoryButton
          label="Redo"
          shortcut="Ctrl+Y"
          ariaShortcut="Control+Y Control+Shift+Z"
          available={canRedo}
          onClick={onRedo}
        />
      </div>
    </div>
  );
}
