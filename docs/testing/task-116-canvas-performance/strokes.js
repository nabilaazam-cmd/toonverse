// The 2,000 test strokes of Task 035 (client/src/features/canvas/spike/CanvasSpike.jsx), repeated here
// because Task 117 removes that page. The fingerprint proves that they are the same strokes.

const PANEL_WIDTH = 800;
const PANEL_HEIGHT = 1200;
const SEED = 6202;
const STROKE_COUNT = 2000;
const MIN_POINTS = 20;
const MAX_POINTS = 50;
const MAX_STEP = 12;
const EXPECTED_FINGERPRINT = 571242605;

// mulberry32: a small random number generator. The same seed always gives the same numbers.
function mulberry32(seed) {
  let state = seed;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(next, min, max) {
  return min + Math.floor(next() * (max - min + 1));
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function generatePoints() {
  const next = mulberry32(SEED);
  const strokes = [];
  for (let stroke = 0; stroke < STROKE_COUNT; stroke += 1) {
    const pointCount = randomInt(next, MIN_POINTS, MAX_POINTS);
    let x = randomInt(next, 0, PANEL_WIDTH);
    let y = randomInt(next, 0, PANEL_HEIGHT);
    const points = [x, y];
    for (let point = 1; point < pointCount; point += 1) {
      x = clamp(x + randomInt(next, -MAX_STEP, MAX_STEP), 0, PANEL_WIDTH);
      y = clamp(y + randomInt(next, -MAX_STEP, MAX_STEP), 0, PANEL_HEIGHT);
      points.push(x, y);
    }
    strokes.push(points);
  }
  return strokes;
}

function fingerprint(strokes) {
  let sum = 0;
  for (const points of strokes) {
    for (let i = 0; i < points.length; i += 2) {
      sum = (sum * 31 + points[i] * 7 + points[i + 1]) % 1000000007;
    }
  }
  return sum;
}

const allPoints = generatePoints();
if (fingerprint(allPoints) !== EXPECTED_FINGERPRINT) {
  throw new Error('These are not the strokes of Task 035');
}

const shapes = allPoints.map((points, index) => ({
  type: 'stroke',
  id: `stroke-${index}`,
  tool: 'brush',
  color: '#111111',
  size: 4,
  opacity: 1,
  points,
}));

function makeScene(layerShapes) {
  return {
    formatVersion: 1,
    width: PANEL_WIDTH,
    height: PANEL_HEIGHT,
    layers: layerShapes.map((layer, index) => ({
      id: `layer-${index + 1}`,
      name: `Layer ${index + 1}`,
      visible: true,
      locked: false,
      opacity: 1,
      shapes: layer,
    })),
  };
}

// The active layer is the top one, which is the last.
export const SCENES = {
  busy: {
    label: 'All 2,000 strokes on the active layer',
    scene: makeScene([shapes]),
  },
  other: {
    label: 'All 2,000 strokes on another layer (as in Task 035)',
    scene: makeScene([shapes, []]),
  },
  ten: {
    label: '10 layers of 200 strokes',
    scene: makeScene(
      Array.from({ length: 10 }, (_, index) => shapes.slice(index * 200, index * 200 + 200)),
    ),
  },
};
