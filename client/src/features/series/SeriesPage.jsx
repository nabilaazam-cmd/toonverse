import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { getSeries, updateSeries } from '../../api/series.js';
import { createEpisode, listEpisodes } from '../../api/episodes.js';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import FormError from '../../components/ui/FormError.jsx';
import Input from '../../components/ui/Input.jsx';
import NotFound from '../../components/ui/NotFound.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import EpisodeList, { errorMessage } from './EpisodeList.jsx';

// The series page at /series/:seriesId (Task 4.13), following wireframe 04 ("Series page").
// It loads one of the user's series (GET /api/series/:seriesId) and its episodes
// (GET /api/series/:seriesId/episodes) at the same time, lets the user change the title and
// description (PATCH /api/series/:seriesId), and lists the episodes (EpisodeList).
// States: loading, not found, error ("Try again" loads again), and the page itself.
//
// Not found: the API answers a missing series and someone else's series the same way
// (404 NOT_FOUND), and a badly formatted id with 400 VALIDATION_ERROR. All three show the same
// "Series not found" page, which never says which case it was.
//
// Episodes (Task 4.14): "+ New episode" adds an untitled draft
// (POST /api/series/:seriesId/episodes); renaming, Up/Down and Delete are in EpisodeList. This
// page keeps the episode list, so the delete series flow (Task 4.15) can count the episodes.
// "Delete series" is shown disabled until Task 4.15 turns it on.
// ProtectedRoute (Task 3.25) only shows this page to a logged-in user.

const LOAD_ERROR_MESSAGE = "Couldn't load this series.";
const NOT_FOUND_MESSAGE = "This series doesn't exist, or it has been deleted.";
const SAVED_MESSAGE = 'Series saved';
const SAVE_FAILED_MESSAGE = "Couldn't save the series. Try again.";
const EPISODE_ADDED_MESSAGE = 'Episode added';
const CREATE_FAILED_MESSAGE = "Couldn't add an episode. Try again.";
const RELOAD_FAILED_MESSAGE =
  "Couldn't reload the episode list. Reload the page to see the latest episodes.";

// The same rules and wording as the Create Series modal (Task 4.12) and docs/api.md.
const TITLE_MESSAGE = 'Title must be 1-100 characters.';
const DESCRIPTION_MESSAGE = 'Description must be at most 1000 characters.';
const TITLE_MAX = 100;
const DESCRIPTION_MAX = 1000;
const FIELD_MESSAGES = { title: TITLE_MESSAGE, description: DESCRIPTION_MESSAGE };

const BACK_LINK_CLASS =
  'inline-flex items-center gap-1 rounded text-sm text-accent hover:underline ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

// Checks the form with the rules of PATCH /api/series/:seriesId, after trimming.
// Returns an object of field -> message, empty when everything is fine.
function validate({ title, description }) {
  const errors = {};
  const trimmedTitle = title.trim();
  if (trimmedTitle.length < 1 || trimmedTitle.length > TITLE_MAX) errors.title = TITLE_MESSAGE;
  if (description.trim().length > DESCRIPTION_MAX) errors.description = DESCRIPTION_MESSAGE;
  return errors;
}

// A missing series, someone else's series, or a badly formatted id (see the top of this file).
function isNotFound(error) {
  return error?.code === 'NOT_FOUND' || error?.code === 'VALIDATION_ERROR';
}

export default function SeriesPage() {
  const { seriesId } = useParams();
  // key: opening another series starts the page afresh, so nothing of the old one is shown.
  return <SeriesPageContent key={seriesId} seriesId={seriesId} />;
}

function SeriesPageContent({ seriesId }) {
  // status: 'loading' | 'ready' | 'notFound' | 'error'.
  const [status, setStatus] = useState('loading');
  const [series, setSeries] = useState(null);
  const [episodes, setEpisodes] = useState([]);
  // Changing this number runs the loading effect again ("Try again").
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // active turns false when the page closes (or a newer load starts), so a late answer
    // never updates a page that is no longer shown.
    let active = true;
    Promise.all([getSeries(seriesId), listEpisodes(seriesId)]).then(
      ([loadedSeries, loadedEpisodes]) => {
        if (!active) return;
        setSeries(loadedSeries);
        setEpisodes(loadedEpisodes);
        setStatus('ready');
      },
      (error) => {
        if (!active) return;
        setStatus(isNotFound(error) ? 'notFound' : 'error');
      },
    );
    return () => {
      active = false;
    };
  }, [seriesId, attempt]);

  function handleRetry() {
    setStatus('loading');
    setAttempt((current) => current + 1);
  }

  if (status === 'notFound') {
    return (
      <NotFound
        title="Series not found"
        message={NOT_FOUND_MESSAGE}
        backTo="/dashboard"
        backLabel="Back to Dashboard"
      />
    );
  }

  return (
    <main className="bg-paper px-4 py-8 text-ink">
      <div className="mx-auto max-w-5xl">
        {/* Shows "< Dashboard" (wireframe 04); screen readers hear "Back to Dashboard". */}
        <Link to="/dashboard" className={BACK_LINK_CLASS}>
          <span aria-hidden="true">&lt; Dashboard</span>
          <span className="sr-only">Back to Dashboard</span>
        </Link>

        {/* Before the series has loaded its title is not known, so screen readers get a plain
            "Series" heading instead; sr-only keeps it off the screen, so nothing moves. */}
        {(status === 'loading' || status === 'error') && <h1 className="sr-only">Series</h1>}

        {status === 'loading' && (
          <div className="flex justify-center py-10 text-muted">
            <Spinner size="lg" label="Loading the series" />
          </div>
        )}

        {status === 'error' && (
          <div className="mt-6 flex flex-col items-start gap-3">
            <FormError message={LOAD_ERROR_MESSAGE} className="w-full" />
            <Button variant="secondary" onClick={handleRetry}>
              Try again
            </Button>
          </div>
        )}

        {status === 'ready' && (
          <>
            {/* The saved title: it changes only after a save, not while typing. */}
            <h1 className="mt-4 text-3xl font-bold break-words">{series.title}</h1>
            <SeriesForm
              series={series}
              onSaved={setSeries}
              onNotFound={() => setStatus('notFound')}
            />
            <EpisodesSection
              seriesId={series.id}
              episodes={episodes}
              onEpisodesChange={setEpisodes}
              onSeriesNotFound={() => setStatus('notFound')}
            />
          </>
        )}
      </div>
    </main>
  );
}

// The title and description form (wireframe 04). Save is enabled only when something has
// changed (compared after trimming, which is how the series is saved).
//
// Keeping focus in place while saving (the same idea as ConfirmDialog, Task 4.9): a browser
// cannot keep focus on a disabled field or button, so when saving disables them, focus would
// fall onto the page. So focus moves to the form area itself while saving; afterwards it goes
// to the first field with an error, or to the title.
function SeriesForm({ series, onSaved, onNotFound }) {
  const { showToast } = useToast();
  const sectionRef = useRef(null);
  const titleRef = useRef(null);

  const [values, setValues] = useState({ title: series.title, description: series.description });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  // Whether the series was saving at the last render, to notice when saving has just ended.
  const wasSaving = useRef(false);

  useEffect(() => {
    if (saving) {
      sectionRef.current?.focus();
    } else if (wasSaving.current) {
      (sectionRef.current?.querySelector('[aria-invalid="true"]') ?? titleRef.current)?.focus();
    }
    wasSaving.current = saving;
  }, [saving]);

  const changed =
    values.title.trim() !== series.title || values.description.trim() !== series.description;

  // Editing a field clears its old error, so the message does not stay after a fix.
  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving || !changed) return;
    setFormError(null);

    const errors = validate(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      const updated = await updateSeries(series.id, {
        title: values.title.trim(),
        description: values.description.trim(),
      });
      // The fields show what was saved (trimmed), and the page heading updates.
      setValues({ title: updated.title, description: updated.description });
      onSaved(updated);
      showToast(SAVED_MESSAGE, { type: 'success' });
    } catch (error) {
      if (error?.code === 'NOT_FOUND') {
        // The series was deleted (for example in another tab) while this page was open.
        onNotFound();
        return;
      }
      const fromServer = {};
      if (error?.code === 'VALIDATION_ERROR' && Array.isArray(error.details)) {
        for (const detail of error.details) {
          if (FIELD_MESSAGES[detail?.field])
            fromServer[detail.field] = FIELD_MESSAGES[detail.field];
        }
      }
      if (Object.keys(fromServer).length > 0) {
        // The server found a problem the browser check missed: show it under its field.
        setFieldErrors(fromServer);
      } else {
        // Anything else (no connection, logged out, suspended, server error) is shown above
        // the fields. API errors carry a message meant for users; other errors do not.
        setFormError(typeof error?.code === 'string' ? error.message : SAVE_FAILED_MESSAGE);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-label="Series details"
      className="mt-6 focus:outline-none"
    >
      {/* noValidate: the checks above show the messages, not the browser's own pop-ups. */}
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FormError message={formError} />
        {/* No maxLength: longer text shows the error message instead of being cut silently. */}
        <Input
          ref={titleRef}
          label="Series title"
          name="title"
          value={values.title}
          onChange={handleChange}
          error={fieldErrors.title}
          disabled={saving}
          autoComplete="off"
          className="max-w-xl"
        />
        <Input
          label="Description"
          name="description"
          multiline
          rows={3}
          value={values.description}
          onChange={handleChange}
          error={fieldErrors.description}
          disabled={saving}
          className="max-w-xl"
        />
        {/* Stacked and full width on a phone, Save and Delete series below the fields (D5). */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="submit"
            variant="secondary"
            loading={saving}
            loadingText="Saving..."
            disabled={!changed}
            className="w-full sm:w-auto"
          >
            Save
          </Button>
          {/* Turned on by the delete series flow (Task 4.15). */}
          <Button variant="danger" disabled className="w-full sm:w-auto">
            Delete series
          </Button>
        </div>
      </form>
    </section>
  );
}

// The Episodes heading, "+ New episode", a message line and the episode list (wireframe 04).
// It runs the episode actions one at a time (runAction) and moves focus after each one.
//
// Focus after an action: the element to focus is kept in focusRequest, and focusTick changes
// so the page updates; the effect then focuses it once the new list is on the screen.
// 'fallback' means: only if focus was lost (the focused row disappeared), go to the heading.
function EpisodesSection({ seriesId, episodes, onEpisodesChange, onSeriesNotFound }) {
  const { showToast } = useToast();
  const sectionRef = useRef(null);
  const headingRef = useRef(null);
  const newButtonRef = useRef(null);
  // busyRef answers straight away, even before the page updates, so a double click can never
  // start two actions; busy is the same value, for drawing the page.
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState(null);
  const focusRequest = useRef(null);
  const [focusTick, setFocusTick] = useState(0);

  useEffect(() => {
    const target = focusRequest.current;
    if (!target) return;
    focusRequest.current = null;

    let element = null;
    if (target === 'new') {
      element = newButtonRef.current;
    } else if (target === 'fallback') {
      const active = document.activeElement;
      if (!active || active === document.body) element = headingRef.current;
    } else {
      element = sectionRef.current?.querySelector(
        `[data-episode-id="${target.episodeId}"][data-control="${target.control}"]`,
      );
    }
    element?.focus();
  }, [focusTick]);

  function requestFocus(target) {
    focusRequest.current = target;
    setFocusTick((tick) => tick + 1);
  }

  async function runAction(action) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setMessage(null);
    try {
      await action();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  // Loads the list again after it turned out to be out of date, then shows why.
  async function reloadEpisodes(reason) {
    try {
      const fresh = await listEpisodes(seriesId);
      onEpisodesChange(fresh);
      setMessage(reason);
    } catch (error) {
      if (isNotFound(error)) {
        onSeriesNotFound();
        return;
      }
      setMessage(RELOAD_FAILED_MESSAGE);
    }
    requestFocus('fallback');
  }

  // "+ New episode": the episode is added to the list only once the server has created it.
  // Focus then goes to its title, so it can be renamed straight away.
  function handleCreate() {
    return runAction(async () => {
      setCreating(true);
      try {
        const episode = await createEpisode(seriesId);
        onEpisodesChange((current) =>
          [...current, episode].sort((first, second) => first.number - second.number),
        );
        requestFocus({ episodeId: episode.id, control: 'title' });
        showToast(EPISODE_ADDED_MESSAGE, { type: 'success' });
      } catch (error) {
        if (error?.code === 'NOT_FOUND') {
          onSeriesNotFound();
          return;
        }
        setMessage(errorMessage(error, CREATE_FAILED_MESSAGE));
      } finally {
        setCreating(false);
      }
    });
  }

  return (
    <section ref={sectionRef} aria-labelledby="episodes-heading" className="mt-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* tabIndex -1: focus can be moved here when the focused row disappears. */}
        <h2
          ref={headingRef}
          id="episodes-heading"
          tabIndex={-1}
          className="text-xl font-bold focus:outline-none"
        >
          Episodes
        </h2>
        {/* aria-disabled, not disabled, while busy, so a pressed button keeps focus. */}
        <Button
          ref={newButtonRef}
          aria-disabled={busy || undefined}
          onClick={busy ? undefined : handleCreate}
          className="w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-60 sm:w-auto"
        >
          {creating ? (
            <span className="inline-flex items-center gap-2">
              <Spinner size="sm" decorative />
              Adding...
            </span>
          ) : (
            '+ New episode'
          )}
        </Button>
      </div>
      <FormError message={message} className="mt-4" />
      <div className="mt-4">
        {episodes.length > 0 ? (
          <EpisodeList
            seriesId={seriesId}
            episodes={episodes}
            busy={busy}
            runAction={runAction}
            onEpisodesChange={onEpisodesChange}
            onReload={reloadEpisodes}
            onError={setMessage}
            onSeriesNotFound={onSeriesNotFound}
            onFocus={requestFocus}
          />
        ) : (
          <EmptyState message="No episodes yet." />
        )}
      </div>
    </section>
  );
}
