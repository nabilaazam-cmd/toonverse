import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import CanvasEditor from '../../../client/src/features/canvas/CanvasEditor.jsx';
import './benchmark.css';
import { measureEditor } from './automaticRun.js';
import { isRecording, recordMove, startRecording, stopRecording } from './recorder.js';
import { SCENES } from './strokes.js';

// The benchmark page of Task 116. It opens the real canvas editor with the 2,000 strokes of Task 035.
// "Run all measurements" uses the editor by itself. Drawing by hand is measured too. See README.md.

function text(name, summary) {
  if (!summary) {
    return '';
  }
  if (summary.largestChange !== undefined) {
    const percent = (value, digits = 0) => `${(value * 100).toFixed(digits)}%`;
    const { from, to, largestChange } = summary;
    return `${name.padEnd(38)} ${percent(from)} to ${percent(to)}, largest change in one picture ${percent(largestChange, 1)}\n`;
  }
  const ms = (value) => `${value.toFixed(1)} ms`;
  const { median, p95, max, count } = summary;
  return `${name.padEnd(38)} median ${ms(median)}, 95% within ${ms(p95)}, slowest ${ms(max)} (${count})\n`;
}

function BenchmarkPage() {
  const [sceneName, setSceneName] = useState('busy');
  const [scene, setScene] = useState(SCENES.busy.scene);
  // A new key opens a fresh editor.
  const [editorKey, setEditorKey] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [report, setReport] = useState('');

  function openScene(name) {
    setSceneName(name);
    setScene(SCENES[name].scene);
    setEditorKey((previous) => previous + 1);
  }

  async function runAll() {
    setIsRunning(true);
    let lines = `${navigator.userAgent}\nScreen scaling ${window.devicePixelRatio}, window ${window.innerWidth} x ${window.innerHeight}\n`;
    try {
      for (const name of Object.keys(SCENES)) {
        flushSync(() => openScene(name));
        lines += `\n${SCENES[name].label}\n`;
        for (const [measurement, summary] of Object.entries(await measureEditor())) {
          lines += text(measurement, summary);
        }
      }
      lines += '\nFinished.';
    } catch (error) {
      lines += `\nFailed: ${error.message}`;
    }
    setReport(lines);
    setIsRunning(false);
  }

  // Measures what is done by hand.
  useEffect(() => {
    if (isRunning) {
      return undefined;
    }
    const isOnCanvas = (event) => Boolean(event.target.closest?.('.konvajs-content'));
    const handleDown = (event) => event.button === 0 && isOnCanvas(event) && startRecording();
    const handleMove = (event) => isOnCanvas(event) && recordMove(event);
    const handleUp = () => {
      if (isRecording()) {
        const { frames, lags } = stopRecording();
        setReport(
          (previous) =>
            `${previous}\nBy hand\n${text('Frames', frames)}${text('Pointer to paint', lags)}`,
        );
      }
    };
    window.addEventListener('pointerdown', handleDown, true);
    window.addEventListener('pointermove', handleMove, true);
    window.addEventListener('pointerup', handleUp, true);
    return () => {
      window.removeEventListener('pointerdown', handleDown, true);
      window.removeEventListener('pointermove', handleMove, true);
      window.removeEventListener('pointerup', handleUp, true);
    };
  }, [isRunning]);

  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-bold">Task 116: canvas benchmark</h1>
      <div className="flex flex-wrap items-center gap-4">
        <label>
          Drawing:{' '}
          <select
            value={sceneName}
            disabled={isRunning}
            onChange={(event) => openScene(event.target.value)}
            className="rounded border px-2 py-1"
          >
            {Object.entries(SCENES).map(([name, { label }]) => (
              <option key={name} value={name}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={isRunning}
          onClick={runAll}
          className="rounded border px-3 py-1 disabled:opacity-50"
        >
          {isRunning ? 'Measuring… do not touch the mouse' : 'Run all measurements'}
        </button>
        <button type="button" onClick={() => setReport('')} className="rounded border px-3 py-1">
          Clear results
        </button>
      </div>
      <CanvasEditor key={editorKey} scene={scene} onChange={setScene} />
      <pre data-testid="report" className="overflow-x-auto text-sm">
        {report}
      </pre>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<BenchmarkPage />);
