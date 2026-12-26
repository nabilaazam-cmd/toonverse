import { useCallback, useState } from 'react';

// Zoom (Task 6.16) and pan (Task 6.17) for the canvas editor.
//
// The drawing is looked at through a viewing area of a fixed size. The view says how the panel lies in
// that area: { scale, x, y }, where x and y are the panel's top left corner in the area. The view is
// editor-only: it is never in the scene or the undo/redo history (docs/data-model.md).
//
// Until the user zooms or pans, the whole panel is shown ("Fit"), also when the window changes size.
// Fit is worked out again on every render instead of being stored, so it is always right for the
// current size.
//
// Panning has no limit: the panel can be moved completely out of the area, and Fit brings it back.

// The limits for zooming by hand. Fit may go below the smallest one, to show all of a tall panel.
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 4;

// The percentages the plus and minus buttons stop at.
const ZOOM_STEPS = [25, 50, 75, 100, 150, 200, 300, 400];

// The room Fit leaves around the panel, in pixels, so that its edges can be seen.
const FIT_MARGIN = 16;

// How fast the wheel zooms: one notch of a mouse wheel is usually 100 pixels, about 16%. A trackpad
// sends many small amounts, which add up to the same zoom for the same distance.
const WHEEL_SPEED = 0.0015;
const MAX_WHEEL_PIXELS = 200;
// Some browsers count the wheel in lines (deltaMode 1) or pages (deltaMode 2) instead of pixels.
const WHEEL_UNIT_PIXELS = { 1: 33, 2: 200 };

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function toPercent(scale) {
  return Math.round(scale * 100);
}

// The view that shows the whole panel in the middle of the area, never larger than 100%.
export function fitView(area, panel) {
  const scale = Math.min(
    1,
    Math.max(1, area.width - 2 * FIT_MARGIN) / panel.width,
    Math.max(1, area.height - 2 * FIT_MARGIN) / panel.height,
  );
  return {
    scale,
    x: (area.width - panel.width * scale) / 2,
    y: (area.height - panel.height * scale) / 2,
  };
}

// Changes the scale and keeps the part of the drawing that is under the point { x, y } where it is.
export function zoomAround(view, point, scale) {
  const ratio = scale / view.scale;
  return {
    scale,
    x: point.x - (point.x - view.x) * ratio,
    y: point.y - (point.y - view.y) * ratio,
  };
}

// The scale after turning the wheel; up (a negative deltaY) zooms in. When Fit has gone below the
// smallest zoom, zooming out further does nothing, and zooming in goes back inside the limits.
export function wheelScale(scale, { deltaY, deltaMode = 0 }) {
  const pixels = clamp(
    deltaY * (WHEEL_UNIT_PIXELS[deltaMode] ?? 1),
    -MAX_WHEEL_PIXELS,
    MAX_WHEEL_PIXELS,
  );
  if (!pixels || (pixels > 0 && scale <= MIN_ZOOM)) {
    return scale;
  }
  return clamp(scale * Math.exp(-pixels * WHEEL_SPEED), MIN_ZOOM, MAX_ZOOM);
}

// The next step up (direction 1) or down (-1), or the same scale when there is none. Whole
// percentages are compared, so a press always changes the number that is shown.
export function stepScale(scale, direction) {
  const percent = toPercent(scale);
  const step =
    direction > 0
      ? ZOOM_STEPS.find((candidate) => candidate > percent)
      : ZOOM_STEPS.findLast((candidate) => candidate < percent);
  return step === undefined ? scale : step / 100;
}

export default function useZoomPan({ panelWidth, panelHeight }) {
  // The viewing area's size, or null when it has none yet (or never, as in the tests' jsdom). The
  // area is then as large as the panel, at 100%.
  const [measured, setMeasured] = useState(null);
  // The view the user zoomed or panned to, or null while the panel is fitted.
  const [chosenView, setChosenView] = useState(null);
  const [panel, setPanel] = useState({ width: panelWidth, height: panelHeight });

  // A panel of another size is fitted again: the old view could show an empty part of it.
  if (panel.width !== panelWidth || panel.height !== panelHeight) {
    setPanel({ width: panelWidth, height: panelHeight });
    setChosenView(null);
  }

  // For the viewing area's element. React calls it before the first paint, and the function it
  // returns when the element goes away.
  const viewportRef = useCallback((element) => {
    function measure() {
      const { clientWidth: width, clientHeight: height } = element;
      setMeasured(width > 0 && height > 0 ? { width, height } : null);
    }
    measure();
    // jsdom, which runs the tests, has no ResizeObserver.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => observer?.disconnect();
  }, []);

  const area = measured ?? { width: panelWidth, height: panelHeight };
  const fitted = measured
    ? fitView(measured, { width: panelWidth, height: panelHeight })
    : { scale: 1, x: 0, y: 0 };
  const view = chosenView ?? fitted;

  // Each zoom starts from the latest view, because several wheel events can arrive before a render.
  function zoom(point, nextScale) {
    setChosenView((previous) => {
      const current = previous ?? fitted;
      const scale = nextScale(current.scale);
      return scale === current.scale ? previous : zoomAround(current, point, scale);
    });
  }

  function zoomStep(direction) {
    const middle = { x: area.width / 2, y: area.height / 2 };
    zoom(middle, (scale) => stepScale(scale, direction));
  }

  return {
    viewportRef,
    area,
    view,
    canZoomIn: stepScale(view.scale, 1) !== view.scale,
    canZoomOut: stepScale(view.scale, -1) !== view.scale,
    // point is where the pointer is in the viewing area; wheel is the browser's wheel event.
    zoomByWheel(point, wheel) {
      zoom(point, (scale) => wheelScale(scale, wheel));
    },
    zoomIn: () => zoomStep(1),
    zoomOut: () => zoomStep(-1),
    // Moves the panel's top left corner to a place in the viewing area. The zoom stays the same.
    panTo({ x, y }) {
      setChosenView((previous) => ({ scale: (previous ?? fitted).scale, x, y }));
    },
    fit: () => setChosenView(null),
  };
}
