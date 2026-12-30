import Konva from 'konva';

// Measures while the mouse button is down on the canvas, for the automatic run and for drawing by hand:
// - frames: the time between two pictures of the browser. 16.7 ms is 60 pictures per second.
// - lags:   the time from a pointer move to the painting that first contains its point. Only while
//           drawing on the top layer. It ends when the canvas is painted, not when the screen shows it.
// - zoom:   the zoom at the start and at the end, and its largest change from one picture to the next.

export function summarize(values) {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const at = (share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
  return { count: sorted.length, median: at(0.5), p95: at(0.95), max: sorted[sorted.length - 1] };
}

export function currentStage() {
  return Konva.stages[Konva.stages.length - 1];
}

function topLayer() {
  return currentStage().getLayers().at(-1);
}

let recording = null;

export function startRecording() {
  const current = { frames: [], lags: [], waiting: [], pointCount: 1, lastPlace: '', scales: [] };
  current.scales.push(currentStage().scaleX());
  recording = current;
  let previous = null;
  function onFrame(time) {
    if (recording !== current) {
      return;
    }
    if (previous !== null) {
      current.frames.push(time - previous);
    }
    previous = time;
    current.scales.push(currentStage().scaleX());
    requestAnimationFrame(onFrame);
  }
  requestAnimationFrame(onFrame);

  const layer = topLayer();
  layer.off('draw.benchmark');
  layer.on('draw.benchmark', () => {
    const painted = (layer.getChildren().at(-1)?.points().length ?? 0) / 2;
    const now = performance.now();
    while (current.waiting.length > 0 && current.waiting[0].pointCount <= painted) {
      current.lags.push(now - current.waiting.shift().time);
    }
  });
}

// Call this for every pointer move. The editor ignores a move to the same place, and so does this.
export function recordMove(event) {
  const place = `${event.clientX},${event.clientY}`;
  if (recording && place !== recording.lastPlace) {
    recording.lastPlace = place;
    recording.pointCount += 1;
    recording.waiting.push({ time: event.timeStamp, pointCount: recording.pointCount });
  }
}

function summarizeZoom(scales) {
  // Zooming out to 80% counts the same as zooming in to 125%, which undoes it.
  const changes = scales.slice(1).map((scale, index) => {
    const ratio = scale / scales[index];
    return Math.max(ratio, 1 / ratio) - 1;
  });
  return { from: scales[0], to: scales.at(-1), largestChange: Math.max(0, ...changes) };
}

export function stopRecording() {
  const { frames, lags, scales } = recording;
  scales.push(currentStage().scaleX());
  recording = null;
  topLayer().off('draw.benchmark');
  return { frames: summarize(frames), lags: summarize(lags), zoom: summarizeZoom(scales) };
}

export function isRecording() {
  return recording !== null;
}
