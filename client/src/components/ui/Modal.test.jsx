import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import Modal from './Modal.jsx';
import { ToastProvider, useToast } from './Toast.jsx';

// Tests for Modal (Task 4.9): Escape, the focus trap, focus going back, the backdrop and the
// inert page behind it. jsdom does not enforce `inert` (clicks and focus still work behind
// it), so these tests check that the attribute is set; a browser check proves it blocks.

// A page with an "Open" button and a modal like the Create Series one.
function ModalPage({ onClose = () => {}, dismissible }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Modal
        open={open}
        title="New series"
        dismissible={dismissible}
        onClose={() => {
          onClose();
          setOpen(false);
        }}
        footer={<button type="button">Create series</button>}
      >
        <label>
          Title <input />
        </label>
      </Modal>
    </>
  );
}

// Focuses the Open button first (fireEvent.click does not move focus), then clicks it.
function openModal() {
  const openButton = screen.getByRole('button', { name: 'Open' });
  openButton.focus();
  fireEvent.click(openButton);
  return openButton;
}

// Renders into <div id="root">, like the real app, so the inert attribute can be checked.
function renderInRoot(ui) {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
  const result = render(ui, { container: root });
  return { root, ...result };
}

describe('Modal', () => {
  it('renders nothing while closed', () => {
    render(<ModalPage />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens as a modal dialog named by its title', () => {
    render(<ModalPage />);
    openModal();

    const dialog = screen.getByRole('dialog', { name: 'New series' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
  });

  it('closes with Escape', () => {
    const onClose = vi.fn();
    render(<ModalPage onClose={onClose} />);
    openModal();

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('ignores Escape and the backdrop when it is not dismissible', () => {
    const onClose = vi.fn();
    render(<ModalPage onClose={onClose} dismissible={false} />);
    openModal();
    const dialog = screen.getByRole('dialog');

    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.click(dialog.parentElement);

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('moves focus into the modal when it opens', () => {
    render(<ModalPage />);
    openModal();

    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
  });

  it('keeps Tab and Shift+Tab inside the modal', () => {
    render(<ModalPage />);
    openModal();
    const dialog = screen.getByRole('dialog');
    const closeButton = screen.getByRole('button', { name: 'Close' });
    const lastButton = screen.getByRole('button', { name: 'Create series' });

    // Tab on the last control wraps to the first.
    lastButton.focus();
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(document.activeElement).toBe(closeButton);

    // Shift+Tab on the first control wraps to the last.
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(lastButton);
  });

  it('gives focus back to the button that opened it', () => {
    render(<ModalPage />);
    const openButton = openModal();

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(document.activeElement).toBe(openButton);
  });

  it('closes on a backdrop click but not on a click inside', () => {
    const onClose = vi.fn();
    render(<ModalPage onClose={onClose} />);
    openModal();
    const dialog = screen.getByRole('dialog');

    fireEvent.click(screen.getByLabelText('Title'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(dialog.parentElement);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // fireEvent returns false when the event's default action was cancelled. For a mouse press,
  // the default action is the browser moving focus, so false means focus stays put.
  it('stops a mouse press on the backdrop from taking focus, but not one inside', () => {
    render(<ModalPage />);
    openModal();
    const backdrop = screen.getByRole('dialog').parentElement;
    const title = screen.getByLabelText('Title');
    title.focus();

    expect(fireEvent.mouseDown(backdrop)).toBe(false);
    expect(document.activeElement).toBe(title);

    expect(fireEvent.mouseDown(title)).toBe(true);
  });

  it('keeps focus and stays open on a backdrop press and click when not dismissible', () => {
    const onClose = vi.fn();
    render(<ModalPage onClose={onClose} dismissible={false} />);
    openModal();
    const backdrop = screen.getByRole('dialog').parentElement;
    const title = screen.getByLabelText('Title');
    title.focus();

    expect(fireEvent.mouseDown(backdrop)).toBe(false);
    fireEvent.click(backdrop);

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(document.activeElement).toBe(title);
  });

  it('makes #root inert while open, with the modal outside it', () => {
    const { root } = renderInRoot(<ModalPage />);
    expect(root.hasAttribute('inert')).toBe(false);

    const openButton = openModal();
    const dialog = screen.getByRole('dialog');
    expect(root.hasAttribute('inert')).toBe(true);
    expect(root.contains(dialog)).toBe(false);
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(root.hasAttribute('inert')).toBe(false);
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(openButton);
  });

  it('keeps #root inert until the last of two open modals closes', () => {
    const noop = () => {};
    function TwoModals({ firstOpen, secondOpen }) {
      return (
        <>
          <Modal open={firstOpen} title="First" onClose={noop} />
          <Modal open={secondOpen} title="Second" onClose={noop} />
        </>
      );
    }
    const { root, rerender } = renderInRoot(<TwoModals firstOpen secondOpen />);
    expect(root.hasAttribute('inert')).toBe(true);

    rerender(<TwoModals firstOpen secondOpen={false} />);
    expect(root.hasAttribute('inert')).toBe(true);

    rerender(<TwoModals firstOpen={false} secondOpen={false} />);
    expect(root.hasAttribute('inert')).toBe(false);
  });

  it('still works when the page has no #root', () => {
    render(<ModalPage />);
    expect(document.getElementById('root')).toBeNull();

    openModal();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});

// Task 091 browser check: on a phone a toast covered the full-screen dialog's buttons. jsdom
// applies no CSS, so this checks the Tailwind layer classes: below sm the modal must be above
// the toast area, from sm it must stay below it (unchanged). The browser check proves the taps.
describe('Modal and toast layers', () => {
  // The z-index a Tailwind class list gives: the unprefixed one (phone) or the sm: one.
  function layer(className, prefix = '') {
    const match = className.split(/\s+/).find((name) => new RegExp(`^${prefix}z-\\d+$`).test(name));
    return match ? Number(match.slice(prefix.length + 2)) : null;
  }

  function ToastThenModal() {
    const { showToast } = useToast();
    const [open, setOpen] = useState(false);
    return (
      <>
        <button
          type="button"
          onClick={() => {
            showToast('Episode moved to number 2', { type: 'success' });
            setOpen(true);
          }}
        >
          Move then open
        </button>
        <Modal open={open} title="Delete episode 2?" role="alertdialog" onClose={() => {}}>
          <p>Body</p>
        </Modal>
      </>
    );
  }

  it('puts the dialog above toasts on a phone and below them from sm, still announcing', () => {
    const { root } = renderInRoot(
      <ToastProvider>
        <ToastThenModal />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Move then open' }));

    const backdrop = screen.getByRole('alertdialog').parentElement;
    const toastArea = screen.getByRole('region', { name: 'Notifications' });

    // Phone: the modal is above the toast area, so its buttons can be tapped.
    expect(layer(backdrop.className)).toBeGreaterThan(layer(toastArea.className));
    // From sm (desktop): unchanged, the toast area stays above the modal's backdrop.
    expect(layer(backdrop.className, 'sm:')).toBe(40);
    expect(layer(toastArea.className, 'sm:') ?? layer(toastArea.className)).toBeGreaterThan(40);

    // The toast is still shown and announced: a polite live region outside the inert #root.
    expect(screen.getByText('Episode moved to number 2')).toBeTruthy();
    expect(toastArea.getAttribute('aria-live')).toBe('polite');
    expect(root.hasAttribute('inert')).toBe(true);
    expect(root.contains(toastArea)).toBe(false);
  });
});
