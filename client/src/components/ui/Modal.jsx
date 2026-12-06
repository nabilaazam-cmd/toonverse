import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

// An accessible pop-up window (Task 4.9), used by ConfirmDialog and the Create Series modal.
// open:            shows the modal; nothing is rendered while it is false.
// onClose:         called by Escape, the "×" button and a click on the dark backdrop.
// title:           the heading; screen readers announce it as the dialog's name.
// description:     optional text under the title, read out with the name.
// footer:          optional buttons along the bottom, for example Cancel and Create series.
// initialFocusRef: optional ref of the element to focus first (otherwise the first control).
// dismissible:     false stops Escape, the backdrop and "×" from closing it (for example while
//                  something is being deleted).
// role:            'dialog', or 'alertdialog' for confirmations (ConfirmDialog).
//
// How it keeps keyboard and screen-reader users inside the modal:
//   1. It is rendered on document.body, outside <div id="root"> (a "portal").
//   2. While it is open, #root gets the `inert` attribute: the page behind cannot be clicked,
//      focused or read by screen readers. The attribute is used, not the `.inert` property,
//      because the test browser (jsdom) ignores the property.
//   3. Tab and Shift+Tab wrap around inside the modal (the "focus trap"), so focus never
//      escapes to the browser's address bar either.
//   4. When it closes, focus goes back to the element that opened it.

// Everything a keyboard user can reach with Tab.
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
  'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// How many modals are open right now. A ConfirmDialog can open on top of another modal, so
// the page is only unlocked when the last one closes.
let openModalCount = 0;

function lockPage() {
  openModalCount += 1;
  if (openModalCount === 1) {
    // Tests that render without #root simply skip this (the ?.).
    document.getElementById('root')?.setAttribute('inert', '');
    document.body.style.overflow = 'hidden';
  }
}

function unlockPage() {
  openModalCount = Math.max(0, openModalCount - 1);
  if (openModalCount === 0) {
    document.getElementById('root')?.removeAttribute('inert');
    document.body.style.overflow = '';
  }
}

export default function Modal({ open, ...props }) {
  if (!open) return null;
  // ModalWindow mounts when the modal opens and unmounts when it closes, so its effect
  // runs exactly once per opening.
  return createPortal(<ModalWindow {...props} />, document.body);
}

function ModalWindow({
  onClose,
  title,
  description,
  children,
  footer,
  initialFocusRef,
  dismissible = true,
  role = 'dialog',
}) {
  const panelRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    // The element that opened the modal (usually the button that was clicked).
    const openedFrom = document.activeElement;
    lockPage();

    const panel = panelRef.current;
    const firstTarget = initialFocusRef?.current ?? panel.querySelector(FOCUSABLE) ?? panel;
    firstTarget.focus();

    return () => {
      // Unlock first: a browser refuses to focus an element while it is inside an inert area.
      unlockPage();
      openedFrom?.focus?.();
    };
  }, [initialFocusRef]);

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      // Only the modal that has focus reacts, never one underneath it.
      event.stopPropagation();
      if (dismissible) onClose?.();
      return;
    }
    if (event.key === 'Tab') {
      event.stopPropagation();
      keepFocusInside(event);
    }
  }

  // Tab on the last control goes to the first; Shift+Tab on the first goes to the last.
  // Anywhere in between, the browser moves focus normally.
  function keepFocusInside(event) {
    const panel = panelRef.current;
    const controls = Array.from(panel.querySelectorAll(FOCUSABLE));
    if (controls.length === 0) {
      event.preventDefault();
      panel.focus();
      return;
    }
    const first = controls[0];
    const last = controls[controls.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && (active === first || active === panel)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  // Only a click on the backdrop itself closes the modal, not a click inside the window.
  function handleBackdropClick(event) {
    if (event.target === event.currentTarget && dismissible) onClose?.();
  }

  // Pressing the mouse on an area that cannot hold focus makes the browser move focus to the
  // page body, out of the modal (found in the Task 4.9 browser check, during ConfirmDialog
  // loading). Cancelling the press on the backdrop keeps focus where it was. The click event
  // still follows, so handleBackdropClick closes the modal whenever closing is allowed.
  // Presses inside the window are left alone, so its fields and buttons still take focus.
  function handleBackdropMouseDown(event) {
    if (event.target === event.currentTarget) event.preventDefault();
  }

  return (
    // On a phone the window fills the screen (a "sheet", wireframe 03); from the sm breakpoint
    // it is a centred card. The backdrop is a mouse convenience only: keyboard users have
    // Escape and the "×" button, so it needs no key handler or role of its own.
    // Layers (Task 091 browser check): toasts are z-50. On a phone the window fills the screen
    // and its buttons sit where toasts appear, so it is z-60, above them, keeping its buttons
    // tappable; toasts are still read out (their live region stays on the page, outside #root).
    // From the sm breakpoint it is a small card, z-40, and toasts show above its backdrop.
    <div
      className="fixed inset-0 z-60 flex items-stretch justify-center bg-ink/50 sm:z-40 sm:items-center sm:p-4"
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
    >
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className="flex h-full w-full flex-col bg-paper text-ink focus:outline-none sm:h-auto sm:max-h-[90vh] sm:max-w-md sm:rounded sm:shadow-lg"
      >
        <div className="flex items-start justify-between gap-4 px-5 pt-5">
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            disabled={!dismissible}
            className="rounded px-2 text-xl leading-none text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
          >
            ×
          </button>
        </div>

        {/* A <div>, not a <p>: a description can hold more than one paragraph. */}
        {description && (
          <div id={descriptionId} className="px-5 pt-2 text-sm text-muted">
            {description}
          </div>
        )}

        {/* A confirmation with no error has no body, so no empty gap is left. */}
        {children ? (
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        ) : (
          <div className="flex-1 pb-4" />
        )}

        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-ink/10 px-5 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
