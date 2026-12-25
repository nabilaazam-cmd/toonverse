import { useId } from 'react';
import { isSameColor, MAX_RECENT_COLORS, PRESET_COLORS } from '../utils/colors.js';

// The colour part of the toolbar (Task 6.12): the browser's own colour input for any colour, the 12
// presets, and the last 8 colours that were drawn with.
//
// It only shows the values it is given and reports the chosen colour as '#rrggbb'. CanvasEditor
// decides when a colour counts as used. How see-through a colour is stays in the Opacity slider.
//
// The recent colours always take up 8 places, empty ones included. Otherwise the toolbar could grow
// after a stroke and push the drawing down while someone is drawing.

// Every swatch has a border, so white and other light colours stay visible on the light toolbar.
// The selected swatch has a dark ring with a white gap, which shows on light and dark colours. The
// focus outline goes around that ring, so both can be seen together.
const SWATCH = 'size-6 rounded-full border';
const COLOR_SWATCH = `${SWATCH} cursor-pointer border-[#33241D]/60 focus-visible:outline-2 focus-visible:outline-offset-[5px] focus-visible:outline-[#33241D]`;
const SWATCH_SELECTED = 'ring-2 ring-[#33241D] ring-offset-2 ring-offset-white';
const EMPTY_SWATCH = `${SWATCH} border-dashed border-[#33241D]/30`;
const SWATCH_ROW = 'flex flex-wrap items-center gap-2.5';

function Swatch({ color, label, selected, onSelect }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      title={label}
      onClick={() => onSelect(color)}
      style={{ backgroundColor: color }}
      className={selected ? `${COLOR_SWATCH} ${SWATCH_SELECTED}` : COLOR_SWATCH}
    />
  );
}

// 'Recent Red' for a preset, 'Recent #12ab34' for any other colour.
function recentLabel(color) {
  const preset = PRESET_COLORS.find(({ value }) => isSameColor(value, color));
  return `Recent ${preset ? preset.name : color}`;
}

export default function ColorPicker({ color, onColorChange, recentColors }) {
  const id = useId();
  const emptyPlaces = Math.max(0, MAX_RECENT_COLORS - recentColors.length);

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-3 text-sm text-[#33241D]">
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="font-medium">
          Colour
        </label>
        <input
          id={id}
          type="color"
          value={color.toLowerCase()}
          onChange={(event) => onColorChange(event.target.value)}
          className="h-8 w-12 cursor-pointer rounded border border-[#33241D]/60 bg-white p-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#33241D]"
        />
      </div>
      <div role="group" aria-label="Preset colours" className={SWATCH_ROW}>
        {PRESET_COLORS.map(({ name, value }) => (
          <Swatch
            key={value}
            color={value}
            label={name}
            selected={isSameColor(value, color)}
            onSelect={onColorChange}
          />
        ))}
      </div>
      <div role="group" aria-label="Recent colours" className={SWATCH_ROW}>
        <span aria-hidden="true" className="font-medium">
          Recent
        </span>
        {recentColors.map((recent) => (
          <Swatch
            key={recent}
            color={recent}
            label={recentLabel(recent)}
            selected={isSameColor(recent, color)}
            onSelect={onColorChange}
          />
        ))}
        {Array.from({ length: emptyPlaces }, (_, index) => (
          <span key={index} aria-hidden="true" className={EMPTY_SWATCH} />
        ))}
      </div>
    </div>
  );
}
