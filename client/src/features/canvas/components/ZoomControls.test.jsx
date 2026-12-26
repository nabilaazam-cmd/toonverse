import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ZoomControls from './ZoomControls.jsx';

// Task 6.16: the zoom buttons and the percentage.

function renderControls(props = {}) {
  const handlers = { onZoomIn: vi.fn(), onZoomOut: vi.fn(), onFit: vi.fn() };
  render(<ZoomControls scale={1} canZoomIn canZoomOut {...handlers} {...props} />);
  return handlers;
}

const button = (name) => screen.getByRole('button', { name });

describe('ZoomControls', () => {
  it('shows minus, the percentage, plus and Fit in one named group', () => {
    renderControls({ scale: 0.4983 });

    const group = screen.getByRole('group', { name: 'Zoom' });
    expect(group.textContent).toBe('Zoom−50%+Fit');
    expect(screen.getByText('50%').getAttribute('aria-live')).toBe('polite');
  });

  it.each([
    ['Zoom in', 'onZoomIn'],
    ['Zoom out', 'onZoomOut'],
    ['Fit', 'onFit'],
  ])('reports a click on %s', (name, handler) => {
    const handlers = renderControls();

    fireEvent.click(button(name));

    Object.entries(handlers).forEach(([key, mock]) => {
      expect(mock).toHaveBeenCalledTimes(key === handler ? 1 : 0);
    });
  });

  it.each([
    ['Zoom in', 'Zoom out', { scale: 4, canZoomIn: false }],
    ['Zoom out', 'Zoom in', { scale: 0.25, canZoomOut: false }],
  ])('makes %s unavailable at its limit, and it keeps the focus', (name, other, props) => {
    const handlers = renderControls(props);

    button(name).focus();
    fireEvent.click(button(name));

    expect(button(name).getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(button(name));
    expect(button(other).hasAttribute('aria-disabled')).toBe(false);
    expect(handlers.onZoomIn).not.toHaveBeenCalled();
    expect(handlers.onZoomOut).not.toHaveBeenCalled();
  });
});
