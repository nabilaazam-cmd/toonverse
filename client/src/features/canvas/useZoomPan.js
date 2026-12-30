import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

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
//
// The wheel does not change the view at once (6.20). It sets a zoom to go to, and the view glides there
// in small steps, one per picture of the browser. Without this, one notch was a jump of 16%, and the
// notches of a fast turn, which arrive together, a jump of 57% in one picture.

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

// The glide after the wheel: the most the zoom changes in one picture (8%), and the most that can be
// left to do (1.8 times, about 8 pictures). What is turned beyond that is dropped, so that the zoom
// stops soon after the wheel does.
export const MAX_FRAME_ZOOM = 1.08;
export const MAX_GLIDE_ZOOM = 1.8;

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

// The scale the glide goes to after one more turn of the wheel. A turn in the direction of the glide adds
// to it. A turn the other way starts from the scale that is shown, so that it works at once.
export function glideTarget(scale, target, wheel) {
  const isSameWay = wheel.deltaY < 0 ? target > scale : target < scale;
  const next = wheelScale(isSameWay ? target : scale, wheel);
  return clamp(next, scale / MAX_GLIDE_ZOOM, scale * MAX_GLIDE_ZOOM);
}

// The scale of the glide's next picture.
export function glideStep(scale, target) {
  return clamp(target, scale / MAX_FRAME_ZOOM, scale * MAX_FRAME_ZOOM);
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

  // The view that is on the screen now, for the glide. Each step starts from it, so that a slow picture
  // never makes the next step larger.
  const shownViewRef = useRef(view);
  useLayoutEffect(() => {
    shownViewRef.current = view;
  });

  // The glide: { target, point, frame }, or null. point is where the pointer was at the last turn of the
  // wheel, and frame is the browser's number for the next step.
  const glideRef = useRef(null);
  const stopGlide = useCallback(() => {
    if (glideRef.current) {
      cancelAnimationFrame(glideRef.current.frame);
      glideRef.current = null;
    }
  }, []);
  // Also when the editor closes, or shows a panel of another size.
  useEffect(() => stopGlide, [stopGlide, panelWidth, panelHeight]);

  function glide() {
    const { target, point } = glideRef.current;
    const shown = shownViewRef.current;
    // The glide ends when its target is on the screen, not when the last step is asked for. A turn of the
    // wheel in between would otherwise start from the older zoom, and the last step would be lost.
    if (shown.scale === target) {
      glideRef.current = null;
      return;
    }
    setChosenView(zoomAround(shown, point, glideStep(shown.scale, target)));
    glideRef.current.frame = requestAnimationFrame(glide);
  }

  // Each zoom starts from the latest view, because several clicks can arrive before a render.
  function zoom(point, nextScale) {
    stopGlide();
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
      if (!wheel.deltaY) {
        return;
      }
      const { scale } = shownViewRef.current;
      const target = glideTarget(scale, glideRef.current?.target ?? scale, wheel);
      if (target === scale) {
        stopGlide();
      } else if (glideRef.current) {
        glideRef.current.target = target;
        glideRef.current.point = point;
      } else {
        glideRef.current = { target, point, frame: requestAnimationFrame(glide) };
      }
    },
    zoomIn: () => zoomStep(1),
    zoomOut: () => zoomStep(-1),
    // Call this when the pointer is pressed on the drawing, so that it does not move under a new stroke or
    // pan.
    stopGlide,
    // Moves the panel's top left corner to a place in the viewing area. The zoom stays the same.
    panTo({ x, y }) {
      stopGlide();
      setChosenView((previous) => ({ scale: (previous ?? fitted).scale, x, y }));
    },
    fit() {
      stopGlide();
      setChosenView(null);
    },
  };
}
