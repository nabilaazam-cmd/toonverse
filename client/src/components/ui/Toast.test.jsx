import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider, useToast } from './Toast.jsx';

// Tests for the toasts (Task 4.9). Fake timers let a test move the clock forward instantly
// instead of really waiting 4 or 6 seconds.

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

// Buttons that show toasts, like the screens that will use useToast().
function ToastButtons() {
  const { showToast } = useToast();
  return (
    <>
      <button type="button" onClick={() => showToast('Series created', { type: 'success' })}>
        Success
      </button>
      <button type="button" onClick={() => showToast('Could not save', { type: 'error' })}>
        Error
      </button>
      <button type="button" onClick={() => showToast('Quick note', { duration: 1000 })}>
        Custom
      </button>
      <button
        type="button"
        onClick={() => ['Toast 1', 'Toast 2', 'Toast 3', 'Toast 4'].forEach((m) => showToast(m))}
      >
        Many
      </button>
    </>
  );
}

function renderToasts(options) {
  return render(
    <ToastProvider>
      <ToastButtons />
    </ToastProvider>,
    options,
  );
}

function click(name) {
  fireEvent.click(screen.getByRole('button', { name }));
}

function wait(milliseconds) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

// The <li> of the toast that shows this text.
function toastWith(text) {
  return screen.getByText(text).closest('li');
}

describe('Toast', () => {
  it('appears and disappears after 4 seconds (success)', () => {
    renderToasts();
    click('Success');
    expect(screen.getByText('Series created')).toBeTruthy();

    wait(3999);
    expect(screen.queryByText('Series created')).not.toBeNull();

    wait(1);
    expect(screen.queryByText('Series created')).toBeNull();
  });

  it('keeps an error for 6 seconds and reads it out as an alert', () => {
    renderToasts();
    click('Error');
    expect(screen.getByRole('alert').textContent).toContain('Could not save');

    wait(5999);
    expect(screen.queryByText('Could not save')).not.toBeNull();

    wait(1);
    expect(screen.queryByText('Could not save')).toBeNull();
  });

  it('uses a custom duration when one is given', () => {
    renderToasts();
    click('Custom');

    wait(1000);
    expect(screen.queryByText('Quick note')).toBeNull();
  });

  it('pauses while hovered and restarts the full time after the pointer leaves', () => {
    renderToasts();
    click('Success');

    fireEvent.mouseEnter(toastWith('Series created'));
    wait(10000);
    expect(screen.queryByText('Series created')).not.toBeNull();

    fireEvent.mouseLeave(toastWith('Series created'));
    wait(3999);
    expect(screen.queryByText('Series created')).not.toBeNull();
    wait(1);
    expect(screen.queryByText('Series created')).toBeNull();
  });

  it('pauses while keyboard focus is inside it', () => {
    renderToasts();
    click('Success');
    const dismiss = screen.getByRole('button', { name: 'Dismiss' });

    act(() => dismiss.focus());
    wait(10000);
    expect(screen.queryByText('Series created')).not.toBeNull();

    act(() => dismiss.blur());
    wait(4000);
    expect(screen.queryByText('Series created')).toBeNull();
  });

  it('only resumes when both the pointer and focus have left', () => {
    renderToasts();
    click('Success');
    const dismiss = screen.getByRole('button', { name: 'Dismiss' });

    fireEvent.mouseEnter(toastWith('Series created'));
    act(() => dismiss.focus());
    fireEvent.mouseLeave(toastWith('Series created'));
    wait(10000);
    expect(screen.queryByText('Series created')).not.toBeNull();

    act(() => dismiss.blur());
    wait(4000);
    expect(screen.queryByText('Series created')).toBeNull();
  });

  it('closes when Dismiss is clicked', () => {
    renderToasts();
    click('Success');

    click('Dismiss');
    expect(screen.queryByText('Series created')).toBeNull();
  });

  it('shows at most three toasts, dropping the oldest', () => {
    renderToasts();
    click('Many');

    expect(screen.queryByText('Toast 1')).toBeNull();
    expect(screen.getByText('Toast 2')).toBeTruthy();
    expect(screen.getByText('Toast 3')).toBeTruthy();
    expect(screen.getByText('Toast 4')).toBeTruthy();
  });

  it('renders the toast area outside #root, so an open modal cannot make it inert', () => {
    const root = document.createElement('div');
    root.id = 'root';
    document.body.appendChild(root);
    renderToasts({ container: root });
    click('Success');

    const area = screen.getByRole('region', { name: 'Notifications' });
    expect(area.getAttribute('aria-live')).toBe('polite');
    expect(root.contains(area)).toBe(false);
    expect(area.contains(screen.getByText('Series created'))).toBe(true);
  });

  it('explains the mistake when useToast() is used without ToastProvider', () => {
    // React reports the thrown error to the console; hide it to keep the output readable.
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<ToastButtons />)).toThrow(
      'useToast() must be used inside <ToastProvider>.',
    );

    consoleError.mockRestore();
  });
});
