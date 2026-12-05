import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ConfirmDialog from './ConfirmDialog.jsx';

// Tests for ConfirmDialog (Task 4.9), using the delete-series wording from wireframe 04.

function renderDialog(props = {}) {
  const handlers = { onConfirm: vi.fn(), onCancel: vi.fn() };
  render(
    <ConfirmDialog
      open
      title='Delete "Moonlit Bakery"?'
      message="This also deletes its 3 episodes. This cannot be undone."
      confirmLabel="Delete series"
      loadingText="Deleting..."
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

describe('ConfirmDialog', () => {
  it('shows the question as an alert dialog with its message', () => {
    renderDialog();

    const dialog = screen.getByRole('alertdialog', { name: 'Delete "Moonlit Bakery"?' });
    const descriptionId = dialog.getAttribute('aria-describedby');
    expect(document.getElementById(descriptionId).textContent).toBe(
      'This also deletes its 3 episodes. This cannot be undone.',
    );
  });

  it('starts with focus on Cancel', () => {
    renderDialog();

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
  });

  it('calls onConfirm when the confirm button is clicked', () => {
    const { onConfirm, onCancel } = renderDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Delete series' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('calls onCancel for Cancel and for Escape', () => {
    const { onConfirm, onCancel } = renderDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });

    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('cannot be dismissed or confirmed again while loading', () => {
    const { onConfirm, onCancel } = renderDialog({ loading: true });
    const dialog = screen.getByRole('alertdialog');

    expect(screen.getByRole('button', { name: 'Cancel' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Deleting...' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Close' }).disabled).toBe(true);

    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.click(dialog.parentElement);

    expect(onCancel).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows an error from the action', () => {
    renderDialog({ error: { message: 'Could not delete the series.' } });

    expect(screen.getByRole('alert').textContent).toBe('Could not delete the series.');
  });

  it('renders nothing while closed', () => {
    renderDialog({ open: false });

    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

// Focus while the action runs (found in the Task 4.9 browser check). A browser drops focus
// from a button when it becomes disabled; ConfirmDialog must keep focus inside the dialog
// during loading and put it back on Cancel if the action fails.
describe('ConfirmDialog focus while loading', () => {
  // A page with the "Delete series" button that opens the dialog. Each step re-renders it
  // with new props, the way the Series page will as its delete request runs.
  function page({ open = true, loading = false, error = null, onCancel = vi.fn() } = {}) {
    return (
      <>
        <button type="button">Open delete dialog</button>
        <ConfirmDialog
          open={open}
          title='Delete "Moonlit Bakery"?'
          message="This also deletes its 3 episodes. This cannot be undone."
          confirmLabel="Delete series"
          loadingText="Deleting..."
          loading={loading}
          error={error}
          onConfirm={vi.fn()}
          onCancel={onCancel}
        />
      </>
    );
  }

  // Renders the page closed, focuses the trigger, then opens the dialog from it.
  function openFromTrigger(onCancel) {
    const { rerender } = render(page({ open: false, onCancel }));
    const trigger = screen.getByRole('button', { name: 'Open delete dialog' });
    trigger.focus();
    rerender(page({ onCancel }));
    return { rerender, trigger };
  }

  it('moves focus to the dialog itself while loading', () => {
    const { rerender } = openFromTrigger();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));

    rerender(page({ loading: true }));

    expect(document.activeElement).toBe(screen.getByRole('alertdialog'));
    expect(screen.getByRole('button', { name: 'Cancel' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Deleting...' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Close' }).disabled).toBe(true);
  });

  it('cannot be closed with Escape while focus is on the loading dialog', () => {
    const onCancel = vi.fn();
    const { rerender } = openFromTrigger(onCancel);
    rerender(page({ loading: true, onCancel }));

    fireEvent.keyDown(document.activeElement, { key: 'Escape' });

    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toBeTruthy();
  });

  it('puts focus back on Cancel after a failed action, so Escape works at once', () => {
    const onCancel = vi.fn();
    const { rerender } = openFromTrigger(onCancel);
    rerender(page({ loading: true, onCancel }));

    const error = { message: 'Could not delete the series.' };
    rerender(page({ loading: false, error, onCancel }));

    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(document.activeElement).toBe(cancel);
    expect(screen.getByRole('alert').textContent).toBe('Could not delete the series.');

    // Escape is sent to whatever has focus, exactly as a real key press would be.
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('keeps focus on the loading dialog when the backdrop is pressed and clicked', () => {
    const onCancel = vi.fn();
    const { rerender } = openFromTrigger(onCancel);
    rerender(page({ loading: true, onCancel }));
    const dialog = screen.getByRole('alertdialog');

    // false: the press was cancelled, so the browser does not move focus to the page.
    expect(fireEvent.mouseDown(dialog.parentElement)).toBe(false);
    fireEvent.click(dialog.parentElement);

    expect(onCancel).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(dialog);

    // The action then fails: focus goes back to Cancel as usual.
    rerender(page({ loading: false, error: { message: 'Could not delete.' }, onCancel }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
  });

  it('still cancels on a backdrop click when it is not loading', () => {
    const onCancel = vi.fn();
    openFromTrigger(onCancel);
    const backdrop = screen.getByRole('alertdialog').parentElement;

    fireEvent.mouseDown(backdrop);
    fireEvent.click(backdrop);

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('returns focus to the trigger when a successful action closes the dialog', () => {
    const { rerender, trigger } = openFromTrigger();
    rerender(page({ loading: true }));

    rerender(page({ open: false, loading: false }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('does not move focus when the dialog simply opens without loading', () => {
    openFromTrigger();

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
  });
});
