import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useZoomPan, {
  fitView,
  glideStep,
  glideTarget,
  MAX_FRAME_ZOOM,
  MAX_GLIDE_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  stepScale,
  toPercent,
  wheelScale,
  zoomAround,
} from './useZoomPan.js';

// Task 6.16: the zoom calculations, and the hook that measures the viewing area and keeps the view.
// Task 6.17: panning.
// Task 6.20: the wheel's zoom glides in small steps, and what stops it.

const PANEL = { width: 800, height: 1200 };

// The point of the panel that is seen at a point of the viewing area.
function panelPoint(view, point) {
  return { x: (point.x - view.x) / view.scale, y: (point.y - view.y) / view.scale };
}

function expectSamePoint(actual, expected) {
  expect(actual.x).toBeCloseTo(expected.x, 6);
  expect(actual.y).toBeCloseTo(expected.y, 6);
}

describe('fitView', () => {
  it('shows the whole panel in the middle, with room around it', () => {
    const view = fitView({ width: 1000, height: 632 }, PANEL);

    expect(view).toEqual({ scale: 0.5, x: 300, y: 16 });
  });

  it('uses the width when that is the tighter side', () => {
    const view = fitView({ width: 432, height: 900 }, PANEL);

    expect(view).toEqual({ scale: 0.5, x: 16, y: 150 });
  });

  it('never enlarges a panel that has room to spare', () => {
    const view = fitView({ width: 1000, height: 600 }, { width: 800, height: 200 });

    expect(view).toEqual({ scale: 1, x: 100, y: 200 });
  });

  it('goes below 25% to show all of a tall panel', () => {
    const view = fitView({ width: 700, height: 512 }, { width: 800, height: 2400 });

    expect(view.scale).toBe(0.2);
    expect(view.y).toBe(16);
    expect(view.y + 2400 * view.scale).toBe(496);
  });

  it('keeps a positive scale in a tiny area', () => {
    expect(fitView({ width: 5, height: 5 }, PANEL).scale).toBeGreaterThan(0);
  });
});

describe('zoomAround', () => {
  it.each([0.25, 0.5, 1.37, 3, 4])('keeps the point under the pointer in place at %f', (scale) => {
    const view = { scale: 0.8, x: 120, y: -45 };
    const pointer = { x: 333, y: 217 };

    const zoomed = zoomAround(view, pointer, scale);

    expect(zoomed.scale).toBe(scale);
    expectSamePoint(panelPoint(zoomed, pointer), panelPoint(view, pointer));
  });
});

describe('wheelScale', () => {
  it('zooms in when the wheel goes up and out when it goes down, and back to where it was', () => {
    const closer = wheelScale(1, { deltaY: -100 });

    expect(closer).toBeCloseTo(1.16, 2);
    expect(wheelScale(1, { deltaY: 100 })).toBeLessThan(1);
    expect(wheelScale(closer, { deltaY: 100 })).toBeCloseTo(1, 10);
  });

  it('gives many small amounts the same zoom as one large one', () => {
    let scale = 1;
    for (let index = 0; index < 50; index += 1) {
      scale = wheelScale(scale, { deltaY: -2 });
    }

    expect(scale).toBeCloseTo(wheelScale(1, { deltaY: -100 }), 10);
  });

  it('stops at 25% and 400%', () => {
    expect(wheelScale(0.26, { deltaY: 200 })).toBe(MIN_ZOOM);
    expect(wheelScale(3.9, { deltaY: -200 })).toBe(MAX_ZOOM);
    expect(wheelScale(MIN_ZOOM, { deltaY: 100 })).toBe(MIN_ZOOM);
    expect(wheelScale(MAX_ZOOM, { deltaY: -100 })).toBe(MAX_ZOOM);
  });

  it('does not enlarge a panel fitted below 25% when zooming out', () => {
    expect(wheelScale(0.2, { deltaY: 100 })).toBe(0.2);
    expect(wheelScale(0.2, { deltaY: -1 })).toBe(MIN_ZOOM);
  });

  it('understands lines and pages, and limits one very large turn', () => {
    expect(wheelScale(1, { deltaY: -3, deltaMode: 1 })).toBeCloseTo(1.16, 2);
    expect(wheelScale(1, { deltaY: -1, deltaMode: 2 })).toBeCloseTo(1.35, 2);
    expect(wheelScale(1, { deltaY: -5000 })).toBe(wheelScale(1, { deltaY: -200 }));
  });

  it('ignores a sideways turn', () => {
    expect(wheelScale(1.5, { deltaY: 0 })).toBe(1.5);
  });
});

describe('stepScale', () => {
  it('stops at every step, up and down', () => {
    const steps = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];

    steps.slice(1).forEach((step, index) => {
      expect(stepScale(steps[index], 1)).toBe(step);
      expect(stepScale(step, -1)).toBe(steps[index]);
    });
  });

  it('goes to the nearest step from a zoom in between', () => {
    expect(stepScale(1.16, 1)).toBe(1.5);
    expect(stepScale(1.16, -1)).toBe(1);
  });

  it('always changes the percentage that is shown', () => {
    // 49.8% is shown as 50%, so the next step up is 75%.
    expect(stepScale(0.498, 1)).toBe(0.75);
  });

  it('has no step past the limits, and none down from below 25%', () => {
    expect(stepScale(MAX_ZOOM, 1)).toBe(MAX_ZOOM);
    expect(stepScale(MIN_ZOOM, -1)).toBe(MIN_ZOOM);
    expect(stepScale(0.2, -1)).toBe(0.2);
    expect(stepScale(0.2, 1)).toBe(MIN_ZOOM);
  });
});

describe('glideTarget and glideStep', () => {
  it('adds up turns in one direction, up to a limit', () => {
    const first = glideTarget(1, 1, { deltaY: -100 });
    expect(first).toBeCloseTo(Math.exp(0.15), 10);
    expect(glideTarget(1, first, { deltaY: -100 })).toBeCloseTo(Math.exp(0.3), 10);
    expect(glideTarget(1, 1.75, { deltaY: -200 })).toBe(MAX_GLIDE_ZOOM);
    expect(glideTarget(1, 0.6, { deltaY: 200 })).toBe(1 / MAX_GLIDE_ZOOM);
  });

  it('turns around at once, from the scale that is shown', () => {
    expect(glideTarget(1, 1.7, { deltaY: 100 })).toBeCloseTo(Math.exp(-0.15), 10);
    expect(glideTarget(1, 0.6, { deltaY: -100 })).toBeCloseTo(Math.exp(0.15), 10);
  });

  it('stays inside the zoom limits', () => {
    expect(glideTarget(3.9, 3.95, { deltaY: -200 })).toBe(MAX_ZOOM);
    expect(glideTarget(0.26, 0.255, { deltaY: 200 })).toBe(MIN_ZOOM);
  });

  it('steps at most 8%, and ends exactly at the target', () => {
    expect(glideStep(1, 2)).toBe(MAX_FRAME_ZOOM);
    expect(glideStep(1, 0.5)).toBe(1 / MAX_FRAME_ZOOM);
    expect(glideStep(1, 1.05)).toBe(1.05);
    expect(glideStep(1, 0.95)).toBe(0.95);
  });
});

describe('useZoomPan', () => {
  let size;
  let observers;
  let latest;
  let frames;

  beforeEach(() => {
    // The browser's pictures, one at a time.
    frames = new Map();
    let frameId = 0;
    vi.stubGlobal('requestAnimationFrame', (callback) => {
      frameId += 1;
      frames.set(frameId, callback);
      return frameId;
    });
    vi.stubGlobal('cancelAnimationFrame', (id) => frames.delete(id));
    size = { width: 1000, height: 632 };
    observers = [];
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => size.width);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => size.height);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback) {
          this.callback = callback;
          this.observe = vi.fn();
          this.disconnect = vi.fn();
          observers.push(this);
        }
      },
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function Area({ height = 1200 }) {
    latest = useZoomPan({ panelWidth: 800, panelHeight: height });
    return <div ref={latest.viewportRef} />;
  }

  function resize(width, height) {
    size = { width, height };
    act(() => observers[0].callback());
  }

  function nextFrame() {
    const callbacks = [...frames.values()];
    frames.clear();
    act(() => callbacks.forEach((callback) => callback()));
  }

  // Shows pictures until the glide has ended, and returns the view of each one.
  function finishGlide() {
    const views = [];
    while (frames.size > 0 && views.length < 200) {
      nextFrame();
      views.push(latest.view);
    }
    expect(frames.size).toBe(0);
    return views;
  }

  // The largest change of the zoom between two pictures, as a ratio.
  function largestStep(views) {
    const ratios = views.slice(1).map((view, index) => view.scale / views[index].scale);
    return Math.max(...ratios.map((ratio) => Math.max(ratio, 1 / ratio)));
  }

  function wheel(deltaY, point = { x: 410, y: 95 }) {
    act(() => latest.zoomByWheel(point, { deltaY }));
  }

  it('starts with the whole panel, and keeps it fitted when the area changes', () => {
    render(<Area />);
    expect(latest.area).toEqual({ width: 1000, height: 632 });
    expect(latest.view).toEqual({ scale: 0.5, x: 300, y: 16 });

    resize(432, 900);

    expect(latest.area).toEqual({ width: 432, height: 900 });
    expect(latest.view).toEqual({ scale: 0.5, x: 16, y: 150 });
  });

  it('zooms by wheel around the pointer, also for events that arrive together', () => {
    render(<Area />);
    const pointer = { x: 410, y: 95 };
    const before = panelPoint(latest.view, pointer);

    act(() => {
      latest.zoomByWheel(pointer, { deltaY: -100 });
      latest.zoomByWheel(pointer, { deltaY: -100 });
    });
    finishGlide();

    expect(latest.view.scale).toBeCloseTo(0.5 * Math.exp(0.3), 10);
    expectSamePoint(panelPoint(latest.view, pointer), before);
  });

  it.each([-100, 100])('glides a fast burst of %i pixel notches in small steps', (deltaY) => {
    render(<Area />);
    act(() => latest.zoomIn());
    const views = [latest.view];
    // Three notches before every picture, as in a fast turn.
    for (let picture = 0; picture < 5; picture += 1) {
      for (let notch = 0; notch < 3; notch += 1) {
        wheel(deltaY);
      }
      nextFrame();
      views.push(latest.view);
    }
    const afterwards = finishGlide();
    views.push(...afterwards);

    expect(largestStep(views)).toBeGreaterThan(1.07);
    expect(largestStep(views)).toBeLessThanOrEqual(MAX_FRAME_ZOOM + 1e-9);
    // It stops soon after the wheel does. The last picture only finds that nothing is left to do.
    expect(afterwards.length).toBeLessThanOrEqual(9);
  });

  it('keeps the point under the pointer in place in every picture, also when the pointer moves', () => {
    render(<Area />);
    for (const pointer of [
      { x: 410, y: 95 },
      { x: 700, y: 500 },
    ]) {
      wheel(-200, pointer);
      const before = panelPoint(latest.view, pointer);
      for (let picture = 0; picture < 2; picture += 1) {
        nextFrame();
        expectSamePoint(panelPoint(latest.view, pointer), before);
      }
    }
    // The first turn was not finished yet when the pointer moved.
    const last = { x: 700, y: 500 };
    const before = panelPoint(latest.view, last);
    expect(finishGlide().length).toBeGreaterThan(0);
    expectSamePoint(panelPoint(latest.view, last), before);
  });

  it.each([
    [-100, MAX_ZOOM],
    [100, MIN_ZOOM],
  ])('stops exactly at the limit for turns of %i, and turns back at once', (deltaY, limit) => {
    render(<Area />);
    for (let notch = 0; notch < 60; notch += 1) {
      wheel(deltaY);
      nextFrame();
    }
    finishGlide();
    expect(latest.view.scale).toBe(limit);

    wheel(deltaY);
    expect(frames.size).toBe(0);

    wheel(-deltaY);
    nextFrame();
    expect(latest.view.scale / limit).toBeCloseTo(
      deltaY < 0 ? 1 / MAX_FRAME_ZOOM : MAX_FRAME_ZOOM,
      10,
    );
  });

  it('loses no turn that arrives after a step but before the step is shown', () => {
    render(<Area />);
    wheel(-40);
    act(() => {
      const [step] = frames.values();
      frames.clear();
      step();
      latest.zoomByWheel({ x: 410, y: 95 }, { deltaY: -40 });
    });
    finishGlide();
    expect(latest.view.scale).toBeCloseTo(0.5 * Math.exp(0.12), 10);
  });

  it('goes on gliding after a sideways turn', () => {
    render(<Area />);
    wheel(-100);
    wheel(0);
    finishGlide();
    expect(latest.view.scale).toBeCloseTo(0.5 * Math.exp(0.15), 10);
  });

  it.each([
    ['Fit', () => latest.fit(), { scale: 0.5, x: 300, y: 16 }],
    ['the plus button', () => latest.zoomIn(), { scale: 0.75 }],
    ['the minus button', () => latest.zoomOut(), { scale: 0.5 }],
    ['a pan', () => latest.panTo({ x: 10, y: 20 }), { scale: 0.54, x: 10, y: 20 }],
    ['a press on the drawing', () => latest.stopGlide(), { scale: 0.54 }],
  ])('stops gliding for %s', (name, action, expected) => {
    render(<Area />);
    wheel(-200);
    nextFrame();
    expect(latest.view.scale).toBeCloseTo(0.54, 10);
    expect(frames.size).toBe(1);

    act(action);

    expect(frames.size).toBe(0);
    for (const [key, value] of Object.entries(expected)) {
      expect(latest.view[key]).toBeCloseTo(value, 10);
    }
  });

  it('stops gliding when the editor closes or gets a panel of another size', () => {
    const { rerender, unmount } = render(<Area />);
    wheel(-200);
    nextFrame();
    rerender(<Area height={600} />);
    expect(frames.size).toBe(0);
    expect(latest.view).toEqual(fitView(size, { width: 800, height: 600 }));

    wheel(-200);
    expect(frames.size).toBe(1);
    unmount();
    expect(frames.size).toBe(0);
  });

  it('zooms with the buttons around the middle of the area', () => {
    render(<Area />);
    const middle = { x: 500, y: 316 };
    const before = panelPoint(latest.view, middle);

    act(() => latest.zoomIn());
    expect(latest.view.scale).toBe(0.75);
    expectSamePoint(panelPoint(latest.view, middle), before);

    act(() => latest.zoomOut());
    expect(latest.view.scale).toBe(0.5);
  });

  it('knows when a button has no step left', () => {
    render(<Area />);
    expect([latest.canZoomIn, latest.canZoomOut]).toEqual([true, true]);

    for (let index = 0; index < 8; index += 1) {
      act(() => latest.zoomIn());
    }
    expect(toPercent(latest.view.scale)).toBe(400);
    expect([latest.canZoomIn, latest.canZoomOut]).toEqual([false, true]);

    for (let index = 0; index < 8; index += 1) {
      act(() => latest.zoomOut());
    }
    expect(toPercent(latest.view.scale)).toBe(25);
    expect([latest.canZoomIn, latest.canZoomOut]).toEqual([true, false]);
  });

  it('keeps the chosen zoom when the area changes, until Fit', () => {
    render(<Area />);
    act(() => latest.zoomIn());
    const chosen = latest.view;

    resize(432, 900);
    expect(latest.view).toBe(chosen);

    act(() => latest.fit());
    expect(latest.view).toEqual({ scale: 0.5, x: 16, y: 150 });
  });

  it('fits again when the panel gets another size, and stays so when the size comes back', () => {
    const { rerender } = render(<Area />);
    act(() => latest.zoomIn());

    rerender(<Area height={600} />);
    expect(latest.view).toEqual(fitView(size, { width: 800, height: 600 }));

    rerender(<Area height={1200} />);
    expect(latest.view).toEqual({ scale: 0.5, x: 300, y: 16 });
  });

  it('pans to any place, also far outside the area, without changing the zoom', () => {
    render(<Area />);

    act(() => latest.panTo({ x: -5000, y: 4000 }));
    expect(latest.view).toEqual({ scale: 0.5, x: -5000, y: 4000 });

    act(() => latest.zoomIn());
    act(() => latest.panTo({ x: 10, y: 20 }));
    expect(latest.view).toEqual({ scale: 0.75, x: 10, y: 20 });

    act(() => latest.fit());
    expect(latest.view).toEqual({ scale: 0.5, x: 300, y: 16 });
  });

  it('zooms around the pointer after a pan, also when both arrive together', () => {
    render(<Area />);
    const pointer = { x: 410, y: 95 };

    act(() => {
      latest.panTo({ x: 40, y: -60 });
      latest.zoomByWheel(pointer, { deltaY: -100 });
    });
    finishGlide();

    expect(latest.view.scale).toBeCloseTo(0.5 * Math.exp(0.15), 10);
    expectSamePoint(
      panelPoint(latest.view, pointer),
      panelPoint({ scale: 0.5, x: 40, y: -60 }, pointer),
    );
  });

  it('keeps the place the user panned to when the area changes, but fits a panel of another size', () => {
    const { rerender } = render(<Area />);
    act(() => latest.panTo({ x: 10, y: 20 }));

    resize(432, 900);
    expect(latest.view).toEqual({ scale: 0.5, x: 10, y: 20 });

    rerender(<Area height={600} />);
    expect(latest.view).toEqual(fitView(size, { width: 800, height: 600 }));
  });

  it('is as large as the panel, at 100%, while the area has no size', () => {
    size = { width: 0, height: 0 };
    render(<Area />);

    expect(latest.area).toEqual(PANEL);
    expect(latest.view).toEqual({ scale: 1, x: 0, y: 0 });

    resize(1000, 632);
    expect(latest.view.scale).toBe(0.5);
  });

  it('stops watching the area when it goes away', () => {
    const { container, unmount } = render(<Area />);
    expect(observers).toHaveLength(1);
    expect(observers[0].observe).toHaveBeenCalledWith(container.firstChild);

    unmount();

    expect(observers[0].disconnect).toHaveBeenCalledTimes(1);
  });
});
