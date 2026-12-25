import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Toolbar from './Toolbar.jsx';

// Task 6.10: the toolbar shows the tool and brush settings it is given and reports changes. The
// connection to the editor is tested in CanvasEditor.test.jsx.

function renderToolbar(props = {}) {
  const handlers = {
    onToolChange: vi.fn(),
    onBrushSizeChange: vi.fn(),
    onBrushOpacityChange: vi.fn(),
  };
  const all = { tool: 'brush', brushSize: 4, brushOpacity: 1, ...handlers, ...props };
  const view = render(<Toolbar {...all} />);
  return { ...handlers, update: (next) => view.rerender(<Toolbar {...all} {...next} />) };
}

const brushButton = () => screen.getByRole('button', { name: 'Brush' });
const sizeSlider = () => screen.getByRole('slider', { name: 'Size' });
const opacitySlider = () => screen.getByRole('slider', { name: 'Opacity' });

describe('Toolbar', () => {
  it('is a named group with only the brush button and the two sliders', () => {
    renderToolbar();

    expect(screen.getByRole('group', { name: 'Drawing tools' })).toBeTruthy();
    expect(screen.getAllByRole('button')).toEqual([brushButton()]);
    expect(screen.getAllByRole('slider')).toEqual([sizeSlider(), opacitySlider()]);
  });

  it('shows the brush as selected only while it is the active tool', () => {
    const { update } = renderToolbar();
    expect(brushButton().getAttribute('aria-pressed')).toBe('true');
    const selectedLook = brushButton().className;

    update({ tool: 'eraser' });
    expect(brushButton().getAttribute('aria-pressed')).toBe('false');
    expect(brushButton().className).not.toBe(selectedLook);
  });

  it('reports the brush when its button is clicked', () => {
    const { onToolChange } = renderToolbar({ tool: 'eraser' });

    fireEvent.click(brushButton());

    expect(onToolChange).toHaveBeenCalledTimes(1);
    expect(onToolChange).toHaveBeenCalledWith('brush');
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
