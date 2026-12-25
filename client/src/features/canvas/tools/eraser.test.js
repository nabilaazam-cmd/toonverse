import { describe, expect, it } from 'vitest';
import { addStrokePoint, finishStroke } from './brush.js';
import { startEraserStroke } from './eraser.js';

// Task 6.11: an eraser stroke has the same 6.3 scene format fields as a brush stroke.

const SETTINGS = Object.freeze({ color: '#336699', size: 20, opacity: 0.5 });
const POINT = Object.freeze({ x: 10.5, y: 20 });

describe('startEraserStroke', () => {
  it('makes an eraser stroke with exactly the scene format fields, without changing its inputs', () => {
    // The inputs are frozen, so any attempt to change them throws.
    expect(startEraserStroke(POINT, SETTINGS)).toEqual({
      type: 'stroke',
      id: expect.any(String),
      tool: 'eraser',
      color: '#336699',
      size: 20,
      opacity: 0.5,
      points: [10.5, 20],
    });
  });

  it('gives every stroke its own id', () => {
    expect(startEraserStroke(POINT, SETTINGS).id).not.toBe(startEraserStroke(POINT, SETTINGS).id);
  });

  it('stays an eraser stroke when points are added and when it is finished', () => {
    const tap = finishStroke(startEraserStroke(POINT, SETTINGS));
    expect(tap).toMatchObject({ tool: 'eraser', points: [10.5, 20, 10.5, 20] });

    const line = finishStroke(addStrokePoint(startEraserStroke(POINT, SETTINGS), { x: 30, y: 40 }));
    expect(line).toMatchObject({ tool: 'eraser', points: [10.5, 20, 30, 40] });
  });
});
