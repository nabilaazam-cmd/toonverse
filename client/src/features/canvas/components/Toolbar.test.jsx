import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Toolbar from './Toolbar.jsx';

// Task 6.10: the toolbar shows the tool and brush settings it is given and reports changes. The
// connection to the editor is tested in CanvasEditor.test.jsx.
// Task 6.11: the eraser button.
// Task 6.12: the colour picker, whose own tests are in ColorPicker.test.jsx.
// Task 6.15: the undo and redo buttons.
// Task 6.17: the hand button.

function renderToolbar(props = {}) {
  const handlers = {
    onToolChange: vi.fn(),
    onBrushSizeChange: vi.fn(),
    onBrushOpacityChange: vi.fn(),
    onBrushColorChange: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
  };
  const all = {
    tool: 'brush',
    brushSize: 4,
    brushOpacity: 1,
    brushColor: '#111111',
    recentColors: [],
    canUndo: false,
    canRedo: false,
    ...handlers,
    ...props,
  };
  const view = render(<Toolbar {...all} />);
  return { ...handlers, update: (next) => view.rerender(<Toolbar {...all} {...next} />) };
}

const brushButton = () => screen.getByRole('button', { name: 'Brush' });
const eraserButton = () => screen.getByRole('button', { name: 'Eraser' });
const handButton = () => screen.getByRole('button', { name: 'Hand' });
const undoButton = () => screen.getByRole('button', { name: 'Undo' });
const redoButton = () => screen.getByRole('button', { name: 'Redo' });
const sizeSlider = () => screen.getByRole('slider', { name: 'Size' });
const opacitySlider = () => screen.getByRole('slider', { name: 'Opacity' });

describe('Toolbar', () => {
  it('is a named group with the tool buttons, the two sliders, the colours and then undo and redo', () => {
    renderToolbar();

    expect(screen.getByRole('group', { name: 'Drawing tools' })).toBeTruthy();
    const presets = within(screen.getByRole('group', { name: 'Preset colours' }));
    expect(screen.getAllByRole('button')).toEqual([
      brushButton(),
      eraserButton(),
      handButton(),
      ...presets.getAllByRole('button'),
      undoButton(),
      redoButton(),
    ]);
    expect(screen.getAllByRole('slider')).toEqual([sizeSlider(), opacitySlider()]);
    const colorInput = screen.getByLabelText('Colour');
    expect(
      opacitySlider().compareDocumentPosition(colorInput) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('passes the colours to the colour picker and reports only the colour that is chosen', () => {
    const { onToolChange, onBrushColorChange } = renderToolbar({
      tool: 'eraser',
      brushColor: '#e53935',
      recentColors: ['#12ab34'],
    });
    expect(screen.getByLabelText('Colour').value).toBe('#e53935');

    fireEvent.click(screen.getByRole('button', { name: 'Blue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Recent #12ab34' }));

    expect(onBrushColorChange.mock.calls).toEqual([['#1e88e5'], ['#12ab34']]);
    expect(onToolChange).not.toHaveBeenCalled();
  });

  it('shows only the active tool as selected, with the same look for every tool', () => {
    const { update } = renderToolbar();
    const pressed = () =>
      [brushButton(), eraserButton(), handButton()].map((button) =>
        button.getAttribute('aria-pressed'),
      );
    const selectedLook = brushButton().className;
    const otherLook = eraserButton().className;
    expect(pressed()).toEqual(['true', 'false', 'false']);
    expect(otherLook).not.toBe(selectedLook);

    update({ tool: 'eraser' });
    expect(pressed()).toEqual(['false', 'true', 'false']);
    expect(eraserButton().className).toBe(selectedLook);
    expect(brushButton().className).toBe(otherLook);

    update({ tool: 'hand' });
    expect(pressed()).toEqual(['false', 'false', 'true']);
    expect(handButton().className).toBe(selectedLook);
  });

  it('reports the tool whose button is clicked', () => {
    const { onToolChange } = renderToolbar();

    fireEvent.click(eraserButton());
    fireEvent.click(handButton());
    fireEvent.click(brushButton());

    expect(onToolChange.mock.calls).toEqual([['eraser'], ['hand'], ['brush']]);
  });

  it('has sliders from 1 to 100 in whole steps', () => {
    renderToolbar();

    [sizeSlider(), opacitySlider()].forEach((slider) => {
      expect([slider.min, slider.max, slider.step]).toEqual(['1', '100', '1']);
    });
  });

  it('shows the current values, on screen and to screen readers', () => {
    const { update } = renderToolbar();
    expect(sizeSlider().value).toBe('4');
    expect(sizeSlider().getAttribute('aria-valuetext')).toBe('4 px');
    expect(screen.getByText('4 px')).toBeTruthy();
    expect(opacitySlider().value).toBe('100');
    expect(opacitySlider().getAttribute('aria-valuetext')).toBe('100%');
    expect(screen.getByText('100%')).toBeTruthy();

    update({ brushSize: 62, brushOpacity: 0.35 });
    expect(sizeSlider().value).toBe('62');
    expect(screen.getByText('62 px')).toBeTruthy();
    expect(opacitySlider().value).toBe('35');
    expect(screen.getByText('35%')).toBeTruthy();
  });

  it('reports the size as a number', () => {
    const { onBrushSizeChange, onBrushOpacityChange } = renderToolbar();

    fireEvent.change(sizeSlider(), { target: { value: '25' } });

    expect(onBrushSizeChange.mock.calls).toEqual([[25]]);
    expect(onBrushOpacityChange).not.toHaveBeenCalled();
  });

  it('reports the opacity as a fraction, 1% being 0.01', () => {
    const { onBrushSizeChange, onBrushOpacityChange } = renderToolbar({ brushOpacity: 0.5 });

    fireEvent.change(opacitySlider(), { target: { value: '1' } });
    fireEvent.change(opacitySlider(), { target: { value: '100' } });

    expect(onBrushOpacityChange.mock.calls).toEqual([[0.01], [1]]);
    expect(onBrushSizeChange).not.toHaveBeenCalled();
  });

  it('shows every percentage as a whole number', () => {
    const { update } = renderToolbar();

    // 0.29 * 100 is 28.999999999999996 in JavaScript, so the display has to round.
    for (let percent = 1; percent <= 100; percent += 1) {
      update({ brushOpacity: percent / 100 });
      expect(opacitySlider().value).toBe(String(percent));
      expect(screen.getByText(`${percent}%`)).toBeTruthy();
    }
  });
});

describe('Toolbar history', () => {
  const isUnavailable = (button) => button.getAttribute('aria-disabled') === 'true';

  it('is a named group that says which keys do the same', () => {
    renderToolbar();

    const group = within(screen.getByRole('group', { name: 'History' }));
    expect(group.getAllByRole('button')).toEqual([undoButton(), redoButton()]);
    expect([undoButton().title, redoButton().title]).toEqual(['Undo (Ctrl+Z)', 'Redo (Ctrl+Y)']);
    expect(undoButton().getAttribute('aria-keyshortcuts')).toBe('Control+Z');
    expect(redoButton().getAttribute('aria-keyshortcuts')).toBe('Control+Y Control+Shift+Z');
  });

  it.each([
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ])('with canUndo %s and canRedo %s, only what is possible works', (canUndo, canRedo) => {
    const { onUndo, onRedo } = renderToolbar({ canUndo, canRedo });

    expect([isUnavailable(undoButton()), isUnavailable(redoButton())]).toEqual([
      !canUndo,
      !canRedo,
    ]);
    fireEvent.click(undoButton());
    expect([onUndo.mock.calls.length, onRedo.mock.calls.length]).toEqual([canUndo ? 1 : 0, 0]);
    fireEvent.click(redoButton());
    expect([onUndo.mock.calls.length, onRedo.mock.calls.length]).toEqual([
      canUndo ? 1 : 0,
      canRedo ? 1 : 0,
    ]);
  });

  it('keeps the focus on a button that becomes unavailable', () => {
    const { update } = renderToolbar({ canUndo: true });
    undoButton().focus();

    update({ canUndo: false, canRedo: true });

    expect(isUnavailable(undoButton())).toBe(true);
    expect(undoButton().disabled).toBe(false);
    expect(document.activeElement).toBe(undoButton());
  });
});
