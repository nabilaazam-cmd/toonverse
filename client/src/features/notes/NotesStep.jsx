import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { getNote, saveNote } from '../../api/notes.js';
import Button from '../../components/ui/Button.jsx';
import FormError from '../../components/ui/FormError.jsx';
import Input from '../../components/ui/Input.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { useToast } from '../../components/ui/Toast.jsx';

// The Notes step of the episode workspace (Task 5.4, wireframe 05): one large text box for the
// episode's planning notes, saved with the Save button through GET and
// PUT /api/episodes/:episodeId/notes (docs/api.md, "Episode notes").
//
// States: loading, error ("Try again" loads again), episode gone (the workspace found the
// episode, but it was deleted before its notes loaded), and the editor.
//
// The status line next to Save follows wireframe 05's "Notes save states": "Unsaved changes"
// while the text differs from the last saved text, "Saving..." during a save, then
// "Saved at 14:03". A failed save shows the error toast "Couldn't save your notes. Try again."
// and keeps everything that was typed, so the user can simply press Save again.
//
// The text box stays editable while saving. If the text changes during a save, it still
// differs from what was saved, so "Unsaved changes" comes back when the save ends.
//
// Length: at most 20,000 characters (docs/api.md). There is no maxLength: a longer paste would
// be cut silently. Instead the counter under the box shows the length, and over the limit the
// box shows an error and Save is unavailable until the text is shorter.
//
// Not in this task: auto-save (Task 8.13), the warning before leaving with unsaved changes
// (Task 8.12) and the AI assistant panel (Task 5.6 onwards). Until Task 8.12, changing step or
// leaving the page drops unsaved changes.

export const MAX_NOTE_LENGTH = 20000;

// The short guide from wireframe 05, shown while the box is empty.
export const NOTES_PLACEHOLDER = 'Premise:\nCharacters in this episode:\nScene list:';

const LOAD_ERROR_MESSAGE = "Couldn't load the notes.";
const GONE_ON_LOAD_MESSAGE = "This episode doesn't exist, or it has been deleted.";
export const SAVE_FAILED_MESSAGE = "Couldn't save your notes. Try again.";
const GONE_ON_SAVE_TOAST = "Couldn't save your notes: this episode has been deleted.";
const GONE_ON_SAVE_MESSAGE =
  "This episode has been deleted, so these notes can't be saved. Copy anything you want to " +
  'keep before leaving this page.';
export const TOO_LONG_MESSAGE = 'Notes must be at most 20,000 characters.';

const NUMBER_FORMAT = new Intl.NumberFormat('en-US');

// "Saved at 14:03" for a save today, otherwise "Last saved 10 Nov, 09:25" (the year is added
// when it is not this year). Times are the user's local time.
export function savedLabel(isoDate, now = new Date()) {
  const date = new Date(isoDate);
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === now.toDateString()) return `Saved at ${time}`;
  const day = date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
  return `Last saved ${day}, ${time}`;
}

export default function NotesStep({ episode }) {
  const { showToast } = useToast();
  const textRef = useRef(null);
  // False once the step has closed (another step, or another page), so a save that ends later
  // does not update a step that is no longer shown. Its error toast is still shown.
  const mounted = useRef(true);

  // status: 'loading' | 'ready' | 'gone' | 'error'.
  const [status, setStatus] = useState('loading');
  // Changing this number runs the loading effect again ("Try again").
  const [attempt, setAttempt] = useState(0);
  // What is in the box, and the last saved version of it.
  const [text, setText] = useState('');
  const [saved, setSaved] = useState({ content: '', updatedAt: null });
  const [saving, setSaving] = useState(false);
  // A problem the server found with the content (shown under the box), and the message shown
  // above it when the episode was deleted before a save.
  const [contentError, setContentError] = useState(null);
  const [goneMessage, setGoneMessage] = useState(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    // active turns false when the step closes (or a newer load starts), so a late answer
    // never fills a box that is no longer shown.
    let active = true;
    getNote(episode.id).then(
      (note) => {
        if (!active) return;
        setText(note.content);
        setSaved({ content: note.content, updatedAt: note.updatedAt });
        setStatus('ready');
      },
      (error) => {
        if (!active) return;
        const gone = error?.code === 'NOT_FOUND' || error?.code === 'VALIDATION_ERROR';
        setStatus(gone ? 'gone' : 'error');
      },
    );
    return () => {
      active = false;
    };
  }, [episode.id, attempt]);

  function handleRetry() {
    setStatus('loading');
    setAttempt((current) => current + 1);
  }

  const dirty = text !== saved.content;
  const tooLong = text.length > MAX_NOTE_LENGTH;

  function handleChange(event) {
    setText(event.target.value);
    setContentError(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving || !dirty || tooLong) return;

    // Save is disabled while saving, and a browser cannot keep focus on a disabled button, so
    // the focus moves to the text box, where the user can keep writing.
    if (document.activeElement !== textRef.current) textRef.current?.focus();

    const content = text;
    setSaving(true);
    setContentError(null);
    setGoneMessage(null);
    try {
      const note = await saveNote(episode.id, content);
      if (!mounted.current) return;
      setSaved({ content: note.content, updatedAt: note.updatedAt });
    } catch (error) {
      // The text stays in the box in every case, so nothing typed is lost.
      if (error?.code === 'NOT_FOUND') {
        showToast(GONE_ON_SAVE_TOAST, { type: 'error' });
        if (mounted.current) setGoneMessage(GONE_ON_SAVE_MESSAGE);
        return;
      }
      showToast(SAVE_FAILED_MESSAGE, { type: 'error' });
      const contentProblem =
        error?.code === 'VALIDATION_ERROR' &&
        Array.isArray(error.details) &&
        error.details.some((detail) => detail?.field === 'content');
      if (contentProblem && mounted.current) setContentError(TOO_LONG_MESSAGE);
    } finally {
      if (mounted.current) setSaving(false);
    }
  }

  if (status === 'loading') {
    return (
      <div className="flex justify-center py-8 text-muted">
        <Spinner size="lg" label="Loading the notes" />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="mt-4 flex flex-col items-start gap-3">
        <FormError message={LOAD_ERROR_MESSAGE} className="w-full" />
        <Button variant="secondary" onClick={handleRetry}>
          Try again
        </Button>
      </div>
    );
  }

  if (status === 'gone') {
    return (
      <div className="mt-4 flex flex-col items-start gap-3">
        <FormError message={GONE_ON_LOAD_MESSAGE} className="w-full" />
        <Link
          to="/dashboard"
          className="inline-flex items-center justify-center rounded border border-ink bg-paper px-4 py-2 text-sm font-semibold text-ink hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  let statusText = '';
  if (saving) statusText = 'Saving...';
  else if (dirty) statusText = 'Unsaved changes';
  else if (saved.updatedAt) statusText = savedLabel(saved.updatedAt);

  return (
    // noValidate: the length check below shows the message, not the browser's own pop-up.
    <form onSubmit={handleSubmit} noValidate className="mt-4 flex flex-col gap-3">
      <FormError message={goneMessage} />

      {/* The status line and Save (wireframe 05: "Unsaved changes" next to Save). On a phone
          they stack, with Save full width. role="status" reads each new state out politely;
          it is always present, so the first change is read too. */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-4">
        <p
          role="status"
          className={`min-h-5 text-sm ${dirty && !saving ? 'font-semibold text-ink' : 'text-muted'}`}
        >
          {statusText}
        </p>
        <Button
          type="submit"
          loading={saving}
          loadingText="Saving..."
          disabled={!dirty || tooLong}
          className="w-full sm:w-auto"
        >
          Save
        </Button>
      </div>

      {/* The counter is the field's hint, so screen readers hear the length with the box. */}
      <Input
        ref={textRef}
        label="Episode notes"
        name="content"
        multiline
        rows={16}
        value={text}
        onChange={handleChange}
        placeholder={NOTES_PLACEHOLDER}
        hint={`${NUMBER_FORMAT.format(text.length)} / ${NUMBER_FORMAT.format(MAX_NOTE_LENGTH)} characters`}
        error={tooLong ? TOO_LONG_MESSAGE : contentError}
        spellCheck
      />
    </form>
  );
}
