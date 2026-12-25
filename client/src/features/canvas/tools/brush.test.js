import { describe, expect, it } from 'vitest';
import { addStrokePoint, finishStroke, startBrushStroke } from './brush.js';

// Task 6.9: the brush's pure functions build one stroke in the 6.3 scene format.

const BRUSH = Object.freeze({ color: '#336699', size: 6, opacity: 0.8 });

// A frozen stroke, so any attempt to change it throws.
function frozenStroke(points) {
  return Object.freeze({
    ...startBrushStroke({ x: 0, y: 0 }, BRUSH),
    points: Object.freeze(points),
  });
}

describe('startBrushStroke', () => {
  it('makes a brush stroke with exactly the scene format fields', () => {
    expect(startBrushStroke({ x: 10.5, y: 20.25 }, BRUSH)).toEqual({
      type: 'stroke',
      id: expect.stringMatching(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/),
      tool: 'brush',
      color: '#336699',
      size: 6,
      opacity: 0.8,
      points: [10.5, 20.25],
    });
  });

  it('gives every stroke its own id', () => {
    const first = startBrushStroke({ x: 0, y: 0 }, BRUSH);
    const second = startBrushStroke({ x: 0, y: 0 }, BRUSH);

    expect(first.id).not.toBe(second.id);
  });
});

describe('addStrokePoint', () => {
  it('adds the point at the end, unrounded, without changing the stroke it was given', () => {
    const stroke = frozenStroke([10, 10]);
    const next = addStrokePoint(stroke, { x: 12.75, y: 14.5 });

    expect(next).toEqual({ ...stroke, points: [10, 10, 12.75, 14.5] });
    expect(stroke.points).toEqual([10, 10]);
  });

  it('returns the same stroke for a point equal to the last one', () => {
    const stroke = frozenStroke([10, 10, 20, 20]);

    expect(addStrokePoint(stroke, { x: 20, y: 20 })).toBe(stroke);
  });

  it('keeps a point that differs in one direction only, or repeats an earlier point', () => {
    const stroke = frozenStroke([10, 10, 20, 20]);

    expect(addStrokePoint(stroke, { x: 20, y: 21 }).points).toEqual([10, 10, 20, 20, 20, 21]);
    expect(addStrokePoint(stroke, { x: 21, y: 20 }).points).toEqual([10, 10, 20, 20, 21, 20]);
    expect(addStrokePoint(stroke, { x: 10, y: 10 }).points).toEqual([10, 10, 20, 20, 10, 10]);
  });
});

describe('finishStroke', () => {
  it('stores a tap as the same point twice, keeping the id and settings', () => {
    const stroke = frozenStroke([10, 15]);

    expect(finishStroke(stroke)).toEqual({ ...stroke, points: [10, 15, 10, 15] });
    expect(stroke.points).toEqual([10, 15]);
  });

  it('leaves a longer stroke as it is', () => {
    const stroke = frozenStroke([10, 10, 20, 20]);

    expect(finishStroke(stroke)).toBe(stroke);
  });
});
