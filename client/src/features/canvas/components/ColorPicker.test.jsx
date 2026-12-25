import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PRESET_COLORS } from '../utils/colors.js';
import ColorPicker from './ColorPicker.jsx';

// Task 6.12: the picker shows the colour and the recent colours it is given, and reports the chosen
// one. When a colour becomes recent is tested in CanvasEditor.test.jsx.

function renderPicker(props = {}) {
  const onColorChange = vi.fn();
  const all = { color: '#111111', recentColors: [], onColorChange, ...props };
  const view = render(<ColorPicker {...all} />);
  return {
    onColorChange,
    container: view.container,
    update: (next) => view.rerender(<ColorPicker {...all} {...next} />),
  };
}

const colorInput = () => screen.getByLabelText('Colour');
const swatchesIn = (name) => within(screen.getByRole('group', { name })).queryAllByRole('button');
const presets = () => swatchesIn('Preset colours');
const recents = () => swatchesIn('Recent colours');
const label = (button) => button.getAttribute('aria-label');
const selectedLabels = () => screen.queryAllByRole('button', { pressed: true }).map(label);

describe('ColorPicker', () => {
  it('has a labelled native colour input that shows the current colour', () => {
    const { update } = renderPicker();
    expect(colorInput().type).toBe('color');
    expect(colorInput().value).toBe('#111111');

    update({ color: '#12AB34' });
    expect(colorInput().value).toBe('#12ab34');
  });

  it('reports a colour chosen in the colour input', () => {
    const { onColorChange } = renderPicker();

    fireEvent.input(colorInput(), { target: { value: '#12ab34' } });

    expect(onColorChange.mock.calls).toEqual([['#12ab34']]);
  });

  it('has a named swatch in its own colour for each preset, and reports its exact value', () => {
    const { onColorChange } = renderPicker();
    expect(presets().map(label)).toEqual(PRESET_COLORS.map(({ name }) => name));

    presets().forEach((swatch, index) => {
      const expected = document.createElement('div');
      expected.style.backgroundColor = PRESET_COLORS[index].value;
      expect(swatch.style.backgroundColor).toBe(expected.style.backgroundColor);
      fireEvent.click(swatch);
    });

    expect(onColorChange.mock.calls).toEqual(PRESET_COLORS.map(({ value }) => [value]));
  });

  it('shows the recent colours in the given order and reports the one that is clicked', () => {
    const { onColorChange } = renderPicker({ recentColors: ['#12ab34', '#e53935'] });
    expect(recents().map(label)).toEqual(['Recent #12ab34', 'Recent Red']);

    fireEvent.click(recents()[0]);

    expect(onColorChange.mock.calls).toEqual([['#12ab34']]);
  });

  it('always keeps 8 places for the recent colours', () => {
    const { update } = renderPicker();
    const places = () =>
      screen.getByRole('group', { name: 'Recent colours' }).querySelectorAll('.size-6').length;
    expect(recents()).toHaveLength(0);
    expect(places()).toBe(8);

    update({ recentColors: ['#111111', '#e53935'] });
    expect(recents()).toHaveLength(2);
    expect(places()).toBe(8);

    update({ recentColors: Array.from({ length: 8 }, (_, index) => `#00000${index}`) });
    expect(recents()).toHaveLength(8);
    expect(places()).toBe(8);
  });

  it('marks the current colour as selected, with a ring, ignoring letter case', () => {
    const { update } = renderPicker({ recentColors: ['#12ab34', '#e53935'] });
    expect(selectedLabels()).toEqual(['Black']);
    expect(presets()[0].className).toContain('ring-2');
    expect(presets()[1].className).not.toContain('ring-2');

    update({ color: '#E53935' });
    expect(selectedLabels()).toEqual(['Red', 'Recent Red']);

    update({ color: '#12ab34' });
    expect(selectedLabels()).toEqual(['Recent #12ab34']);

    update({ color: '#abcdef' });
    expect(selectedLabels()).toEqual([]);
  });
});
