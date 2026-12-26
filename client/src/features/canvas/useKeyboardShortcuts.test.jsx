import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import useKeyboardShortcuts, { useSpaceHeld } from './useKeyboardShortcuts.js';

// Task 6.15: the keys, and where they do nothing. The connection to the editor's history is tested in
// CanvasEditor.test.jsx.
// Task 6.17: holding Space.

function Page({ onUndo, onRedo, children }) {
  useKeyboardShortcuts({ onUndo, onRedo });
  return children ?? null;
}

function renderPage(children) {
  const onUndo = vi.fn();
  const onRedo = vi.fn();
  const view = render(
    <Page onUndo={onUndo} onRedo={onRedo}>
      {children}
    </Page>,
  );
  return {
    ...view,
    onUndo,
    onRedo,
    calls: () => [onUndo.mock.calls.length, onRedo.mock.calls.length],
  };
}

// Presses a key with Ctrl. Returns whether the browser's own action was stopped.
const press = (key, options = {}, target = document.body) =>
  !fireEvent.keyDown(target, { key, ctrlKey: true, ...options });

describe('useKeyboardShortcuts keys', () => {
  it.each([
    ['Ctrl+Z', 'z', {}, [1, 0]],
    ['Ctrl+Z with Caps Lock', 'Z', {}, [1, 0]],
    ['Ctrl+Shift+Z', 'Z', { shiftKey: true }, [0, 1]],
    ['Ctrl+Shift+Z with Caps Lock', 'z', { shiftKey: true }, [0, 1]],
    ['Ctrl+Y', 'y', {}, [0, 1]],
    ['Ctrl+Y with Caps Lock', 'Y', {}, [0, 1]],
  ])('%s works, instead of the browser action', (_name, key, options, expected) => {
    const { calls } = renderPage();

    expect(press(key, options)).toBe(true);

    expect(calls()).toEqual(expected);
  });

  it.each([
    ['Z alone', 'z', { ctrlKey: false }],
    ['Y alone', 'y', { ctrlKey: false }],
    ['Ctrl+Shift+Y', 'Y', { shiftKey: true }],
    ['Ctrl+Alt+Z', 'z', { altKey: true }],
    ['Cmd+Z', 'z', { ctrlKey: false, metaKey: true }],
    ['Ctrl+Cmd+Z', 'z', { metaKey: true }],
    ['Ctrl+S', 's', {}],
    ['Ctrl alone', 'Control', {}],
  ])('%s is left to the browser', (_name, key, options) => {
    const { calls } = renderPage();

    expect(press(key, options)).toBe(false);

    expect(calls()).toEqual([0, 0]);
  });

  it('repeats while the keys are held down', () => {
    const { calls } = renderPage();

    press('z');
    press('z', { repeat: true });
    press('z', { repeat: true });

    expect(calls()).toEqual([3, 0]);
  });

  it('uses the newest functions, and stops when the editor is gone', () => {
    const { onUndo, rerender, unmount } = renderPage();
    const newer = vi.fn();

    rerender(<Page onUndo={newer} onRedo={vi.fn()} />);
    press('z');
    expect(newer).toHaveBeenCalledTimes(1);
    expect(onUndo).not.toHaveBeenCalled();

    unmount();
    expect(press('z')).toBe(false);
    expect(newer).toHaveBeenCalledTimes(1);
  });

  it('leaves a key alone that something else on the page has handled', () => {
    const { calls } = renderPage(
      <button type="button" onKeyDown={(event) => event.preventDefault()}>
        Own keys
      </button>,
    );

    press('z', {}, screen.getByRole('button'));

    expect(calls()).toEqual([0, 0]);
  });
});

describe('useKeyboardShortcuts places', () => {
  it.each([
    ['a text input', <input key="field" data-testid="field" type="text" />],
    ['an input without a type', <input key="field" data-testid="field" />],
    ['a number input', <input key="field" data-testid="field" type="number" />],
    ['a textarea', <textarea key="field" data-testid="field" />],
  ])('leaves the keys to %s', (_name, field) => {
    const { calls } = renderPage(field);

    const stopped = [
      press('z', {}, screen.getByTestId('field')),
      press('Z', { shiftKey: true }, screen.getByTestId('field')),
      press('y', {}, screen.getByTestId('field')),
    ];

    expect(stopped).toEqual([false, false, false]);
    expect(calls()).toEqual([0, 0]);
  });

  it('leaves the keys to editable text', () => {
    const { calls } = renderPage(<div data-testid="field" />);
    // jsdom does not know isContentEditable, which browsers set on every element in editable text.
    Object.defineProperty(screen.getByTestId('field'), 'isContentEditable', { value: true });

    expect(press('z', {}, screen.getByTestId('field'))).toBe(false);

    expect(calls()).toEqual([0, 0]);
  });

  it.each([
    ['a slider', <input key="field" data-testid="field" type="range" />],
    ['a colour input', <input key="field" data-testid="field" type="color" />],
    ['a button', <button key="field" data-testid="field" type="button" />],
  ])('works on %s', (_name, field) => {
    const { calls } = renderPage(field);

    expect(press('z', {}, screen.getByTestId('field'))).toBe(true);
    expect(press('y', {}, screen.getByTestId('field'))).toBe(true);

    expect(calls()).toEqual([1, 1]);
  });

  it('does nothing while a dialog is open, wherever the focus is', () => {
    const { calls } = renderPage(
      <div role="dialog" aria-modal="true">
        <button type="button">Cancel</button>
      </div>,
    );

    press('z', {}, screen.getByRole('button'));
    press('y');

    expect(calls()).toEqual([0, 0]);
  });
});

describe('useSpaceHeld', () => {
  function SpacePage({ isOverCanvas = true, isDrawing = false, children = null }) {
    const isHeld = useSpaceHeld({ isOverCanvas, isDrawing });
    return (
      <>
        <output>{isHeld ? 'held' : 'not held'}</output>
        {children}
      </>
    );
  }

  const isHeld = () => screen.getByRole('status').textContent === 'held';

  // Both return whether the browser's own action was stopped.
  const down = (options = {}, target = document.body) =>
    !fireEvent.keyDown(target, { key: ' ', ...options });
  const up = (target = document.body) => !fireEvent.keyUp(target, { key: ' ' });

  it('is held from the press to the release, through repeats', () => {
    render(<SpacePage />);
    expect(isHeld()).toBe(false);

    expect(down()).toBe(true);
    expect(down({ repeat: true })).toBe(true);
    expect(isHeld()).toBe(true);

    expect(up()).toBe(true);
    expect(isHeld()).toBe(false);
  });

  it('leaves Space alone while the pointer is not over the canvas, also when it gets there later', () => {
    const { rerender } = render(<SpacePage isOverCanvas={false} />);
    expect(down()).toBe(false);

    rerender(<SpacePage isOverCanvas />);

    expect(down({ repeat: true })).toBe(false);
    expect(isHeld()).toBe(false);
    expect(up()).toBe(false);
  });

  it('stays held when the pointer leaves the canvas', () => {
    const { rerender } = render(<SpacePage />);
    down();

    rerender(<SpacePage isOverCanvas={false} />);
    expect(isHeld()).toBe(true);

    expect(up()).toBe(true);
    expect(isHeld()).toBe(false);
  });

  it('takes Space from a focused button only over the canvas', () => {
    const button = <button type="button">Eraser</button>;
    const { rerender } = render(<SpacePage>{button}</SpacePage>);
    const press = () => [down({}, screen.getByRole('button')), up(screen.getByRole('button'))];

    expect(press()).toEqual([true, true]);
    rerender(<SpacePage isOverCanvas={false}>{button}</SpacePage>);
    expect(press()).toEqual([false, false]);
  });

  it('does not count a press during a stroke, not even after the stroke', () => {
    const { rerender } = render(<SpacePage isDrawing />);
    // The page must still not scroll.
    expect(down()).toBe(true);
    expect(isHeld()).toBe(false);

    rerender(<SpacePage />);
    expect(down({ repeat: true })).toBe(true);
    expect(isHeld()).toBe(false);

    up();
    down();
    expect(isHeld()).toBe(true);
  });

  it('is released when the window loses the focus, until a new press', () => {
    render(<SpacePage />);
    down();

    fireEvent.blur(window);
    expect(isHeld()).toBe(false);
    down({ repeat: true });
    expect(isHeld()).toBe(false);

    down();
    expect(isHeld()).toBe(true);
  });

  it.each([
    ['a text input', <input key="field" data-testid="field" />],
    ['a textarea', <textarea key="field" data-testid="field" />],
    [
      'an open dialog',
      <div key="field" aria-modal="true" role="dialog">
        <button type="button" data-testid="field" />
      </div>,
    ],
  ])('leaves Space to %s', (_name, field) => {
    render(<SpacePage>{field}</SpacePage>);

    expect(down({}, screen.getByTestId('field'))).toBe(false);

    expect(isHeld()).toBe(false);
  });

  it.each([
    ['another key', { key: 'a' }],
    ['Ctrl+Space', { ctrlKey: true }],
    ['Alt+Space', { altKey: true }],
    ['Cmd+Space', { metaKey: true }],
  ])('ignores %s', (_name, options) => {
    render(<SpacePage />);

    expect(down(options)).toBe(false);

    expect(isHeld()).toBe(false);
  });

  it('stops listening when the editor is gone', () => {
    render(<SpacePage />).unmount();

    expect(down()).toBe(false);
  });
});
