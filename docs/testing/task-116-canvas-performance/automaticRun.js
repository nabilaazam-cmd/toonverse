import { currentStage, recordMove, startRecording, stopRecording } from './recorder.js';

// Uses the editor the way a person does, with made-up mouse events: one per picture of the browser. The
// wheel is also turned in whole notches at a fixed time apart, as a real mouse wheel does.

const STEPS = 120;
const WHEEL_STEPS = 40;
const WHEEL_PIXELS = 40;

// One notch of a real mouse wheel, and turns of it: how many notches, and the milliseconds between them.
const NOTCH_PIXELS = 100;
const NOTCH_TURNS = [
  { name: 'Slow notches', count: 10, interval: 150 },
  { name: 'Fast notches', count: 24, interval: 15 },
  { name: 'Burst', count: 24, interval: 4 },
];

export function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

export async function waitFrames(count) {
  for (let frame = 0; frame < count; frame += 1) {
    await nextFrame();
  }
}

function canvas() {
  return document.querySelector('.konvajs-content');
}

// The middle of the viewing area plus an offset, in page coordinates.
function place(offsetX, offsetY) {
  const area = document.querySelector('[data-testid="canvas-viewport"]').getBoundingClientRect();
  return {
    clientX: area.left + area.width / 2 + offsetX,
    clientY: area.top + area.height / 2 + offsetY,
  };
}

// A curve that stays near the middle, inside the panel also when the whole panel is shown.
function curve(step) {
  return place(80 * Math.cos(step / 9), 120 * Math.sin(step / 7));
}

// A browser sends a pointer event and a mouse event for every mouse action. Panning needs both.
function mouse(type, at, isDown = true) {
  const options = { ...at, bubbles: true, cancelable: true, button: 0, buttons: isDown ? 1 : 0 };
  const event = new PointerEvent(`pointer${type}`, { ...options, pointerId: 1, isPrimary: true });
  if (type === 'move') {
    recordMove(event);
  }
  canvas().dispatchEvent(event);
  canvas().dispatchEvent(new MouseEvent(`mouse${type}`, options));
}

function chooseTool(label) {
  const buttons = [...document.querySelectorAll('[aria-label="Drawing tools"] button')];
  buttons.find((button) => button.textContent === label).click();
}

async function drag() {
  mouse('down', curve(0));
  await waitFrames(2);
  startRecording();
  for (let step = 1; step <= STEPS; step += 1) {
    mouse('move', curve(step));
    await nextFrame();
  }
  await waitFrames(2);
  const result = stopRecording();
  mouse('up', curve(STEPS), false);
  await waitFrames(5);
  return result;
}

function turnWheel(deltaY) {
  canvas().dispatchEvent(
    new WheelEvent('wheel', { ...place(0, 0), deltaY, bubbles: true, cancelable: true }),
  );
}

// Waits until the zoom has been the same for a few pictures.
async function waitForZoom() {
  let scale = null;
  for (let same = 0; same < 4; same += 1) {
    if (currentStage().scaleX() !== scale) {
      scale = currentStage().scaleX();
      same = 0;
    }
    await nextFrame();
  }
}

async function wheel(deltaY) {
  startRecording();
  for (let step = 0; step < WHEEL_STEPS; step += 1) {
    turnWheel(deltaY);
    await nextFrame();
  }
  await waitForZoom();
  return stopRecording();
}

async function wheelNotches(deltaY, { count, interval }) {
  startRecording();
  const start = performance.now();
  for (let notch = 0; notch < count; notch += 1) {
    // Counted from the start, so that a late notch does not delay the ones after it.
    const wait = start + notch * interval - performance.now();
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, wait)));
    turnWheel(deltaY);
  }
  await waitForZoom();
  return stopRecording();
}

function fit() {
  const buttons = [...document.querySelectorAll('[role="group"] button')];
  buttons.find((button) => button.textContent === 'Fit').click();
}

// All measurements for the drawing that is open now.
export async function measureEditor() {
  await waitFrames(10);
  const result = {};
  const strokesBefore = currentStage().find('Line').length;

  chooseTool('Brush');
  await waitFrames(2);
  // The first stroke only warms up.
  await drag();
  const drawn = await drag();
  result['Drawing: frames'] = drawn.frames;
  result['Drawing: pointer to paint'] = drawn.lags;
  chooseTool('Eraser');
  await waitFrames(2);
  const erased = await drag();
  result['Erasing: frames'] = erased.frames;
  if (currentStage().find('Line').length !== strokesBefore + 3) {
    throw new Error('The three strokes were not added');
  }

  chooseTool('Hand');
  await waitFrames(2);
  result['Panning, whole panel shown: frames'] = (await drag()).frames;
  const zoomedIn = await wheel(-WHEEL_PIXELS);
  result['Zooming in to 400%: frames'] = zoomedIn.frames;
  result['Zooming in to 400%: zoom'] = zoomedIn.zoom;
  if (currentStage().scaleX() !== 4) {
    throw new Error('The zoom did not reach 400%');
  }
  result['Panning at 400%: frames'] = (await drag()).frames;
  const zoomedOut = await wheel(WHEEL_PIXELS);
  result['Zooming out: frames'] = zoomedOut.frames;
  result['Zooming out: zoom'] = zoomedOut.zoom;

  for (const turn of NOTCH_TURNS) {
    fit();
    await waitFrames(5);
    for (const [direction, deltaY] of [
      ['in', -NOTCH_PIXELS],
      ['out', NOTCH_PIXELS],
    ]) {
      const { frames, zoom } = await wheelNotches(deltaY, turn);
      result[`${turn.name}, ${direction}: frames`] = frames;
      result[`${turn.name}, ${direction}: zoom`] = zoom;
    }
  }
  chooseTool('Brush');
  return result;
}
