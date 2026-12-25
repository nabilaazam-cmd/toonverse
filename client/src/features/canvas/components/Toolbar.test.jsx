import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Toolbar from './Toolbar.jsx';

// Task 6.10: the toolbar shows the tool and brush settings it is given and reports changes. The
// connection to the editor is tested in CanvasEditor.test.jsx.
// Task 6.11: the eraser button.
// Task 6.12: the colour picker, whose own tests are in ColorPicker.test.jsx.

function renderToolbar(props = {}) {
  const handlers = {
    onToolChange: vi.fn(),
    onBrushSizeChange: vi.fn(),
    onBrushOpacityChange: vi.fn(),
    onBrushColorChange: vi.fn(),
  };
  const all = {
    tool: 'brush',
    brushSize: 4,
    brushOpacity: 1,
    brushColor: '#111111',
    recentColors: [],
    ...handlers,
    ...props,
  };
  const view = render(<Toolbar {...all} />);
  return { ...handlers, update: (next) => view.rerender(<Toolbar {...all} {...next} />) };
}

const brushButton = () => screen.getByRole('button', { name: 'Brush' });
const eraserButton = () => screen.getByRole('button', { name: 'Eraser' });
const sizeSlider = () => screen.getByRole('slider', { name: 'Size' });
const opacitySlider = () => screen.getByRole('slider', { name: 'Opacity' });

describe('Toolbar', () => {
  it('is a named group with the tool buttons, the two sliders and then the colours', () => {
    renderToolbar();

    expect(screen.getByRole('group', { name: 'Drawing tools' })).toBeTruthy();
    const presets = within(screen.getByRole('group', { name: 'Preset colours' }));
    expect(screen.getAllByRole('button')).toEqual([
      brushButton(),
      eraserButton(),
      ...presets.getAllByRole('button'),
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

  it('shows only the active tool as selected, with the same look for both tools', () => {
    const { update } = renderToolbar();
    const pressed = () =>
      [brushButton(), eraserButton()].map((button) => button.getAttribute('aria-pressed'));
    const selectedLook = brushButton().className;
    const otherLook = eraserButton().className;
    expect(pressed()).toEqual(['true', 'false']);
    expect(otherLook).not.toBe(selectedLook);

    update({ tool: 'eraser' });
    expect(pressed()).toEqual(['false', 'true']);
    expect(eraserButton().className).toBe(selectedLook);
    expect(brushButton().className).toBe(otherLook);
  });

  it('reports the tool whose button is clicked', () => {
    const { onToolChange } = renderToolbar();

    fireEvent.click(eraserButton());
    fireEvent.click(brushButton());

    expect(onToolChange.mock.calls).toEqual([['eraser'], ['brush']]);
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
