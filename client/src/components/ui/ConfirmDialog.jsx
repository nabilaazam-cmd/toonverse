import { useEffect, useRef } from 'react';
import Button from './Button.jsx';
import FormError from './FormError.jsx';
import Modal from './Modal.jsx';

// Asks "are you sure?" before something that cannot be undone (Task 4.9), built on Modal.
// Used for deleting an episode or a series (Tasks 4.14, 4.15, wireframe 04), unpublishing,
// leaving with unsaved work (8.12) and admin actions (12.10).
//
//   <ConfirmDialog
//     open={confirmOpen}
//     title={`Delete "${series.title}"?`}
//     message="This also deletes its 3 episodes. This cannot be undone."
//     confirmLabel="Delete series"
//     loading={deleting}
//     loadingText="Deleting..."
//     error={deleteError}
//     onConfirm={handleDelete}
//     onCancel={() => setConfirmOpen(false)}
//   />
//
// variant: 'danger' (red, the default) or 'primary' for actions that are not destructive.
// loading and error belong to the screen that runs the action, the same way Button's loading
// does. While loading, both buttons are disabled and Escape, the backdrop and "×" do nothing,
// so a delete cannot be interrupted halfway.
// Focus starts on Cancel, the safe choice: pressing Enter straight away never deletes.
//
// Keeping focus in the right place while loading (found in the Task 4.9 browser check):
// a browser cannot keep focus on a disabled button, so when loading disables Cancel, focus
// would fall out of the dialog onto the page, and Escape would stop working until the user
// pressed Tab. So:
//   - when loading starts, focus moves to the dialog window itself (it accepts focus with
//     tabIndex -1), and stays inside the dialog;
//   - when loading ends and the dialog is still open (the action failed), focus goes back to
//     Cancel, so Escape and Tab work straight away. The error is still read out (role="alert").
// When the action succeeds, the screen closes the dialog, and Modal returns focus to the
// button that opened it.

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
  loading = false,
  loadingText,
  error,
}) {
  const cancelRef = useRef(null);
  // Whether the previous render was loading, so "loading has just ended" can be recognised.
  const wasLoading = useRef(false);

  useEffect(() => {
    if (!open) {
      wasLoading.current = false;
      return;
    }
    const cancelButton = cancelRef.current;
    if (loading) {
      // The dialog window is the element around the buttons with the alertdialog role.
      cancelButton?.closest('[role="alertdialog"]')?.focus();
    } else if (wasLoading.current) {
      cancelButton?.focus();
    }
    wasLoading.current = loading;
  }, [open, loading]);

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      description={message}
      role="alertdialog"
      dismissible={!loading}
      initialFocusRef={cancelRef}
      footer={
        <>
          <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={variant} onClick={onConfirm} loading={loading} loadingText={loadingText}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {error ? <FormError error={error} /> : null}
    </Modal>
  );
}
