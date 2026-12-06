import { useEffect, useId, useRef, useState } from 'react';
import { createSeries } from '../../api/series.js';
import Button from '../../components/ui/Button.jsx';
import FormError from '../../components/ui/FormError.jsx';
import Input from '../../components/ui/Input.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { useToast } from '../../components/ui/Toast.jsx';

// The Create Series modal (Task 4.12), following wireframe 03 ("Create Series modal").
// The dashboard opens it from "+ New series" or "Create your first series".
// open:      shows the modal.
// onClose:   called by Cancel, Escape, "×" and the backdrop (never while the series is saving).
// onCreated: called with the new series from POST /api/series (createSeries, Task 4.10) after
//            it is saved. The dashboard then closes the modal and adds the series to its list.
//
// The browser checks the same rules as the server (docs/api.md, "POST /api/series") only to save
// a round trip; the server still checks everything itself. On success the modal shows the
// "Series created" toast. On an error it stays open and keeps what was typed.
// On a phone the modal fills the screen; Modal (Task 4.9) does that.
//
// Keeping focus inside the modal while saving (the same fix as ConfirmDialog, Task 4.9):
// a browser cannot keep focus on a disabled field or button, so when saving disables them,
// focus would fall out of the modal onto the page. So:
//   - when saving starts, focus moves to the modal window itself (it accepts focus);
//   - when saving fails, focus goes to the first field with an error, or else to the title,
//     so the user can fix it straight away. A form-wide error is read out (role="alert").

const TITLE_MESSAGE = 'Title must be 1-100 characters.';
const DESCRIPTION_MESSAGE = 'Description must be at most 1000 characters.';
const TITLE_MAX = 100;
const DESCRIPTION_MAX = 1000;
const CREATED_MESSAGE = 'Series created';
const CREATE_FAILED_MESSAGE = "Couldn't create the series. Try again.";

const EMPTY_VALUES = { title: '', description: '' };

// Checks the form with the rules of POST /api/series. Both fields are trimmed first, as the
// server does. Returns an object of field -> message, empty when everything is fine.
function validate({ title, description }) {
  const errors = {};
  const trimmedTitle = title.trim();
  if (trimmedTitle.length < 1 || trimmedTitle.length > TITLE_MAX) errors.title = TITLE_MESSAGE;
  if (description.trim().length > DESCRIPTION_MAX) errors.description = DESCRIPTION_MESSAGE;
  return errors;
}

// Turns a server VALIDATION_ERROR into field -> message, in the wireframe's wording.
// Only the two fields of this form are kept: a problem with any other field could not be
// shown under a field, so it is left to the form-wide message instead.
const FIELD_MESSAGES = { title: TITLE_MESSAGE, description: DESCRIPTION_MESSAGE };

function serverFieldErrors(details) {
  const errors = {};
  for (const detail of details) {
    if (FIELD_MESSAGES[detail?.field]) errors[detail.field] = FIELD_MESSAGES[detail.field];
  }
  return errors;
}

export default function CreateSeriesModal({ open, onClose, onCreated }) {
  if (!open) return null;
  // CreateSeriesWindow mounts each time the modal opens, so the fields always start empty.
  return <CreateSeriesWindow onClose={onClose} onCreated={onCreated} />;
}

function CreateSeriesWindow({ onClose, onCreated }) {
  const { showToast } = useToast();
  const formId = useId();
  // The title field gets focus when the modal opens (otherwise it would be the "×" button).
  const titleRef = useRef(null);

  const [values, setValues] = useState(EMPTY_VALUES);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  // Whether the series was saving at the last render, to notice when saving has just failed.
  const wasSaving = useRef(false);

  useEffect(() => {
    const title = titleRef.current;
    const dialog = title?.closest('[role="dialog"]');
    if (saving) {
      dialog?.focus();
    } else if (wasSaving.current) {
      (dialog?.querySelector('[aria-invalid="true"]') ?? title)?.focus();
    }
    wasSaving.current = saving;
  }, [saving]);

  // Editing a field clears its old error, so the message does not stay after a fix.
  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  // The modal cannot be closed while the series is saving (see dismissible below).
  function handleClose() {
    if (!saving) onClose();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setFormError(null);

    const errors = validate(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    let series;
    try {
      series = await createSeries({
        title: values.title.trim(),
        description: values.description.trim(),
      });
    } catch (error) {
      setSaving(false);
      const fromServer =
        error?.code === 'VALIDATION_ERROR' && Array.isArray(error.details)
          ? serverFieldErrors(error.details)
          : {};
      if (Object.keys(fromServer).length > 0) {
        // The server found a problem the browser check missed: show it under its field.
        setFieldErrors(fromServer);
      } else {
        // Anything else (no connection, logged out, suspended, server error) is shown at the
        // top of the form. API errors carry a message meant for users; other errors do not.
        setFormError(typeof error?.code === 'string' ? error.message : CREATE_FAILED_MESSAGE);
      }
      return;
    }

    showToast(CREATED_MESSAGE, { type: 'success' });
    // The dashboard closes the modal, which unmounts this component: no state is set after this.
    onCreated(series);
  }

  return (
    <Modal
      open
      onClose={handleClose}
      title="New series"
      initialFocusRef={titleRef}
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          {/* form={formId}: the footer sits outside the <form>, so the button names it. */}
          <Button type="submit" form={formId} loading={saving} loadingText="Creating...">
            Create series
          </Button>
        </>
      }
    >
      {/* noValidate: the checks above show the messages, not the browser's own pop-ups. */}
      <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FormError message={formError} />
        {/* No maxLength: longer text shows the error message instead of being cut silently. */}
        <Input
          ref={titleRef}
          label="Title"
          name="title"
          hint="1-100 characters"
          value={values.title}
          onChange={handleChange}
          error={fieldErrors.title}
          disabled={saving}
          autoComplete="off"
        />
        <Input
          label="Description (optional)"
          name="description"
          hint="0-1000 characters"
          multiline
          rows={5}
          value={values.description}
          onChange={handleChange}
          error={fieldErrors.description}
          disabled={saving}
        />
      </form>
    </Modal>
  );
}
