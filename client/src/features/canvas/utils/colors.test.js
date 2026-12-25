import { describe, expect, it } from 'vitest';
import { DEFAULT_TOOL_SETTINGS } from '../useCanvasEditor.js';
import { addRecentColor, isSameColor, MAX_RECENT_COLORS, PRESET_COLORS } from './colors.js';

// Task 6.12: the preset colours and the recently used colours.

describe('PRESET_COLORS', () => {
  it('has the 12 approved colours, in order', () => {
    expect(PRESET_COLORS.map(({ name, value }) => [name, value])).toEqual([
      ['Black', '#111111'],
      ['White', '#ffffff'],
      ['Grey', '#6b7280'],
      ['Brown', '#8b5e3c'],
      ['Light skin', '#f2c9a1'],
      ['Red', '#e53935'],
      ['Orange', '#fb8c00'],
      ['Yellow', '#fdd835'],
      ['Green', '#43a047'],
      ['Blue', '#1e88e5'],
      ['Purple', '#8e24aa'],
      ['Pink', '#f48fb1'],
    ]);
  });

  it("starts with the brush's default colour", () => {
    expect(PRESET_COLORS[0].value).toBe(DEFAULT_TOOL_SETTINGS.brushColor);
  });
});

describe('isSameColor', () => {
  it('ignores letter case', () => {
    expect(isSameColor('#ABCDEF', '#abcdef')).toBe(true);
    expect(isSameColor('#abcdef', '#abcdee')).toBe(false);
  });
});

describe('addRecentColor', () => {
  it('puts the newest colour first', () => {
    expect(addRecentColor([], '#111111')).toEqual(['#111111']);
    expect(addRecentColor(['#111111'], '#e53935')).toEqual(['#e53935', '#111111']);
  });

  it('moves a colour that is already there to the front, ignoring letter case', () => {
    expect(addRecentColor(['#111111', '#abcdef', '#e53935'], '#ABCDEF')).toEqual([
      '#abcdef',
      '#111111',
      '#e53935',
    ]);
  });

  it('keeps the 8 newest colours', () => {
    const colors = Array.from({ length: 10 }, (_, index) => `#00000${index}`);

    const recent = colors.reduce(addRecentColor, []);

    expect(MAX_RECENT_COLORS).toBe(8);
    expect(recent).toEqual(colors.slice(2).reverse());
  });

  it('does not change the list it is given', () => {
    const recent = Object.freeze(['#111111', '#e53935']);

    expect(addRecentColor(recent, '#e53935')).toEqual(['#e53935', '#111111']);
    expect(recent).toEqual(['#111111', '#e53935']);
  });
});
