import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { deleteEpisode, reorderEpisodes, updateEpisode } from '../../api/episodes.js';
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx';
import Input from '../../components/ui/Input.jsx';
import { useToast } from '../../components/ui/Toast.jsx';

// The episode table on the series page (Tasks 4.13 and 4.14), following wireframe 04
// ("Series page"): number, title, status, last saved and the episode actions.
// episodes: the list from GET /api/series/:seriesId/episodes, already sorted by number.
// Numbers are shown as they are: they can have gaps after a delete (docs/api.md).
//
// The episode actions (Task 4.14, plus Open from Task 4.17):
//   - Open: a link to the episode's Notes step in the workspace (/episodes/:episodeId/notes,
//     Task 4.16). It is a real link, so it can also be opened in a new tab.
//   - Rename: click a title to change it in place. Enter or Save saves, Escape or Cancel
//     cancels. 0-100 characters after trimming; an empty title shows "(untitled)".
//     PATCH /api/episodes/:episodeId.
//   - Up / Down: swap an episode with its neighbour (PUT /api/series/:seriesId/episodes/order).
//     The order shown changes only after the server answers, using the order it returns, in
//     which the episodes are renumbered 1, 2, 3 ... Up is disabled on the first row and Down
//     on the last. In FYP 1 mock mode the order is kept in memory only and resets when the page
//     reloads (Issue #21 D8); keeping it after a refresh is an FYP 2 check.
//   - Delete: asks first with the shared ConfirmDialog (wireframe 04), then
//     DELETE /api/episodes/:episodeId. The other episodes keep their numbers.
// "+ New episode" is on the series page (SeriesPage.jsx), which keeps the episode list, so the
// delete series flow (Task 4.15) can count the episodes.
// Publish/Unpublish comes with a later task.
//
// One action at a time: while any episode action runs (busy), every action button says it is
// unavailable (aria-disabled) and ignores clicks. aria-disabled is used instead of disabled so
// the button the user pressed keeps keyboard focus; a browser drops focus from a disabled
// button. The Open link does the same, so the page is not left while a change is saving.
//
// On a phone (wireframe 04, D5) each row becomes a small card: number and title on top,
// status and last saved below, then the action buttons, wrapping onto more lines if needed
// (instead of the wireframe's "More" menu, Task 091 decision D10). The column headings are
// then only read by screen readers.
// Changing how a table is laid out can make some browsers forget it is a table, so every part
// also has its table role written out (role="table", "row", "columnheader", "cell").
//
// Props, all from the Episodes section of the series page:
//   seriesId          the series the episodes belong to.
//   episodes          the list to show.
//   busy              true while any episode action is running.
//   runAction(fn)     runs one action: it marks the section busy, clears its old message, runs
//                     fn and waits for it. It does nothing if another action is running.
//   onEpisodesChange  sets the list (a new list, or a function of the current one).
//   onReload(message) loads the list again, then shows message above it.
//   onError(message)  shows message above the list.
//   onSeriesNotFound  the series no longer exists: the page shows "Series not found".
//   onFocus(target)   moves focus after the page updates: { episodeId, control } where control
//                     is 'title', 'up', 'down' or 'delete', or 'new' for "+ New episode".

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// The same rules and wording as docs/api.md and the mock API (0-100 characters, trimmed).
const TITLE_MAX = 100;
const TITLE_MESSAGE = 'Title must be at most 100 characters.';

const RENAMED_MESSAGE = 'Episode renamed';
const DELETED_MESSAGE = 'Episode deleted';
const RENAME_FAILED_MESSAGE = "Couldn't rename the episode. Try again.";
const MOVE_FAILED_MESSAGE = "Couldn't move the episode. Try again.";
const DELETE_FAILED_MESSAGE = "Couldn't delete the episode. Try again.";
const EPISODE_GONE_MESSAGE = 'That episode no longer exists. The episode list has been reloaded.';
const LIST_CHANGED_MESSAGE =
  'The episode list had changed, so it has been reloaded. Check the order and try again.';
const DELETE_DIALOG_MESSAGE =
  'This deletes the episode, its notes and its panels. Other episodes keep their numbers.';

// The status tag colours of wireframe 04: draft grey, published green, unpublished amber.
// The word is always shown, so the colour is never the only clue.
const STATUS_STYLES = {
  draft: 'border-muted/60 bg-ink/5 text-muted',
  published: 'border-green-600 bg-green-50 text-green-800',
  unpublished: 'border-amber-500 bg-amber-50 text-amber-800',
};

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

// Unavailable buttons look faded: disabled (first or last row) or aria-disabled (busy).
const UNAVAILABLE =
  'disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline ' +
  'aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:no-underline';

// Text-style buttons like the wireframe's "Up Down Delete" links, at least 36px tall so they
// are easy to tap on a phone.
const ACTION_CLASS = `inline-flex min-h-9 items-center rounded px-2 text-sm font-semibold hover:underline ${FOCUS_RING} ${UNAVAILABLE}`;

const TITLE_BUTTON_CLASS = `rounded text-left break-words hover:underline ${FOCUS_RING} ${UNAVAILABLE}`;

// API errors carry a message meant for users; any other error (a bug) gets the fallback.
export function errorMessage(error, fallback) {
  return typeof error?.code === 'string' ? error.message : fallback;
}

// "Last saved" in the wording of wireframe 04. Within a day: "just now", "5 minutes ago",
// "2 hours ago". Older: "13 Nov, 09:55", with the year when it is not this year
// ("13 Nov 2025, 09:55"). A time in the future (a clock difference) counts as "just now".
export function formatLastSaved(isoDate, now = new Date()) {
  const date = new Date(isoDate);
  const elapsed = now.getTime() - date.getTime();

  if (elapsed < MINUTE) return 'just now';
  if (elapsed < HOUR) {
    const minutes = Math.floor(elapsed / MINUTE);
    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  }
  if (elapsed < DAY) {
    const hours = Math.floor(elapsed / HOUR);
    return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  }

  const sameYear = date.getFullYear() === now.getFullYear();
  const day = date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${day}, ${time}`;
}

function StatusTag({ status }) {
  return (
    <span
      className={`inline-block rounded-full border px-2 py-0.5 text-xs font-semibold ${STATUS_STYLES[status] ?? STATUS_STYLES.draft}`}
    >
      {status}
    </span>
  );
}

// A button that ignores clicks while busy and says so to screen readers, but keeps focus.
// data-episode-id and data-control let the series page find it again to move focus to it.
function EpisodeButton({ busy, onClick, className, episodeId, control, children, ...rest }) {
  return (
    <button
      type="button"
      {...rest}
      data-episode-id={episodeId}
      data-control={control}
      aria-disabled={busy || undefined}
      onClick={busy ? undefined : onClick}
      className={className}
    >
      {children}
    </button>
  );
}

// The Open link: the episode's Notes step in the workspace. While busy it says it is
// unavailable and a click does not leave the page, like the buttons above.
function OpenLink({ busy, episode }) {
  return (
    <Link
      to={`/episodes/${encodeURIComponent(episode.id)}/notes`}
      data-episode-id={episode.id}
      data-control="open"
      aria-disabled={busy || undefined}
      onClick={busy ? (event) => event.preventDefault() : undefined}
      aria-label={`Open episode ${episode.number}`}
      className={`${ACTION_CLASS} text-accent`}
    >
      Open
    </Link>
  );
}

const HEADER_CELL = 'px-3 py-2 text-left font-semibold';
const CELL = 'sm:table-cell sm:px-3 sm:py-3';

export default function EpisodeList({
  seriesId,
  episodes,
  busy,
  runAction,
  onEpisodesChange,
  onReload,
  onError,
  onSeriesNotFound,
  onFocus,
}) {
  const { showToast } = useToast();
  const renameInputRef = useRef(null);

  // Inline rename: the episode being renamed, what is typed, its error, and whether it saves.
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState('');
  const [renameError, setRenameError] = useState(null);
  const [renaming, setRenaming] = useState(false);

  // Delete: the episode the dialog asks about, whether it is deleting, and its error.
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  // ---------- rename ----------

  function startRename(episode) {
    setEditingId(episode.id);
    setDraft(episode.title);
    setRenameError(null);
  }

  function closeRename(episodeId) {
    setEditingId(null);
    setRenameError(null);
    onFocus({ episodeId, control: 'title' });
  }

  function handleRenameKeyDown(event) {
    if (event.key === 'Escape' && !renaming) {
      event.preventDefault();
      closeRename(editingId);
    }
  }

  async function handleRenameSubmit(event) {
    event.preventDefault();
    if (renaming || busy) return;
    const episode = episodes.find((item) => item.id === editingId);
    if (!episode) return;

    const title = draft.trim();
    if (title.length > TITLE_MAX) {
      setRenameError(TITLE_MESSAGE);
      renameInputRef.current?.focus();
      return;
    }
    // Nothing changed (after trimming): close without asking the server.
    if (title === episode.title) {
      closeRename(episode.id);
      return;
    }

    setRenameError(null);
    await runAction(async () => {
      setRenaming(true);
      try {
        const updated = await updateEpisode(episode.id, { title });
        onEpisodesChange((current) =>
          current.map((item) => (item.id === updated.id ? updated : item)),
        );
        closeRename(episode.id);
        showToast(RENAMED_MESSAGE, { type: 'success' });
      } catch (error) {
        if (error?.code === 'NOT_FOUND') {
          // Deleted elsewhere (for example in another tab): show the list as it is now.
          setEditingId(null);
          await onReload(EPISODE_GONE_MESSAGE);
          return;
        }
        const titleProblem =
          error?.code === 'VALIDATION_ERROR' &&
          Array.isArray(error.details) &&
          error.details.some((detail) => detail?.field === 'title');
        // The field keeps what was typed, and focus goes to it so its error is read out.
        setRenameError(titleProblem ? TITLE_MESSAGE : errorMessage(error, RENAME_FAILED_MESSAGE));
        renameInputRef.current?.focus();
      } finally {
        setRenaming(false);
      }
    });
  }

  // ---------- up and down ----------

  async function handleMove(episode, direction) {
    const index = episodes.findIndex((item) => item.id === episode.id);
    const swapWith = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || swapWith < 0 || swapWith >= episodes.length) return;

    const episodeIds = episodes.map((item) => item.id);
    [episodeIds[index], episodeIds[swapWith]] = [episodeIds[swapWith], episodeIds[index]];

    await runAction(async () => {
      try {
        // The list changes only now, to the order (and numbers) the server returned.
        const reordered = await reorderEpisodes(seriesId, episodeIds);
        onEpisodesChange(reordered);

        // Focus follows the episode. If it has reached the top or bottom, the button pressed
        // is now disabled, so focus goes to the other direction instead.
        const newIndex = reordered.findIndex((item) => item.id === episode.id);
        const atTop = newIndex === 0;
        const atBottom = newIndex === reordered.length - 1;
        let control = direction;
        if (direction === 'up' && atTop) control = atBottom ? 'title' : 'down';
        if (direction === 'down' && atBottom) control = atTop ? 'title' : 'up';
        onFocus({ episodeId: episode.id, control });

        const moved = reordered[newIndex];
        if (moved) showToast(`Episode moved to number ${moved.number}`, { type: 'success' });
      } catch (error) {
        if (error?.code === 'NOT_FOUND') {
          onSeriesNotFound();
          return;
        }
        if (error?.code === 'VALIDATION_ERROR') {
          // The list sent did not match the series any more (an episode was added or deleted
          // elsewhere): show the current list instead.
          await onReload(LIST_CHANGED_MESSAGE);
          return;
        }
        onError(errorMessage(error, MOVE_FAILED_MESSAGE));
      }
    });
  }

  // ---------- delete ----------

  function openDelete(episode) {
    setDeleteError(null);
    setDeleteTarget(episode);
  }

  function closeDelete() {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  }

  async function handleDelete() {
    const episode = deleteTarget;
    if (!episode || deleting) return;

    await runAction(async () => {
      setDeleting(true);
      setDeleteError(null);
      try {
        await deleteEpisode(episode.id);
        const index = episodes.findIndex((item) => item.id === episode.id);
        const remaining = episodes.filter((item) => item.id !== episode.id);
        // Focus goes to the Delete button of the episode that takes its place (or the one
        // before it, for the last row), or to "+ New episode" when none are left.
        const next = remaining[index] ?? remaining[index - 1];

        if (editingId === episode.id) setEditingId(null);
        setDeleteTarget(null);
        onEpisodesChange(remaining);
        onFocus(next ? { episodeId: next.id, control: 'delete' } : 'new');
        showToast(DELETED_MESSAGE, { type: 'success' });
      } catch (error) {
        if (error?.code === 'NOT_FOUND') {
          setDeleteTarget(null);
          await onReload(EPISODE_GONE_MESSAGE);
          return;
        }
        // The dialog stays open with the error, and the list is unchanged.
        setDeleteError(errorMessage(error, DELETE_FAILED_MESSAGE));
      } finally {
        setDeleting(false);
      }
    });
  }

  return (
    <>
      <table role="table" aria-busy={busy || undefined} className="w-full border-collapse text-sm">
        {/* sr-only on a phone: the cards need no headings on screen, screen readers still get them. */}
        <thead role="rowgroup" className="sr-only sm:not-sr-only sm:table-header-group">
          <tr role="row" className="border-b border-ink/15 bg-ink/5">
            <th role="columnheader" scope="col" className={`${HEADER_CELL} w-12`}>
              #
            </th>
            <th role="columnheader" scope="col" className={HEADER_CELL}>
              Title
            </th>
            <th role="columnheader" scope="col" className={HEADER_CELL}>
              Status
            </th>
            <th role="columnheader" scope="col" className={HEADER_CELL}>
              Last saved
            </th>
            <th role="columnheader" scope="col" className={HEADER_CELL}>
              Actions
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup" className="block sm:table-row-group">
          {episodes.map((episode, index) => {
            const editing = episode.id === editingId;
            return (
              <tr
                role="row"
                key={episode.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-ink/15 px-3 py-3 sm:table-row sm:p-0"
              >
                <td role="cell" className={`font-semibold ${CELL}`}>
                  {episode.number}
                </td>
                {/* basis-[70%]: on a phone the title takes the first line, pushing the rest
                    below; while renaming it takes the whole line. */}
                <td
                  role="cell"
                  className={`min-w-0 flex-1 break-words ${editing ? 'basis-full' : 'basis-[70%]'} ${CELL}`}
                >
                  {editing ? (
                    <form
                      onSubmit={handleRenameSubmit}
                      onKeyDown={handleRenameKeyDown}
                      noValidate
                      className="flex flex-wrap items-start gap-2"
                    >
                      {/* No maxLength: longer text shows the error message instead of being
                          cut silently. readOnly, not disabled, while saving keeps focus. */}
                      <Input
                        ref={renameInputRef}
                        autoFocus
                        label={<span className="sr-only">Title of episode {episode.number}</span>}
                        name="title"
                        value={draft}
                        onChange={(event) => {
                          setDraft(event.target.value);
                          setRenameError(null);
                        }}
                        readOnly={renaming}
                        error={renameError}
                        autoComplete="off"
                        className="min-w-0 flex-1 basis-48"
                      />
                      <div className="flex gap-1">
                        <button
                          type="submit"
                          aria-disabled={renaming || busy || undefined}
                          className={`${ACTION_CLASS} border border-ink bg-paper text-ink`}
                        >
                          {renaming ? 'Saving...' : 'Save'}
                        </button>
                        <button
                          type="button"
                          aria-disabled={renaming || undefined}
                          onClick={renaming ? undefined : () => closeRename(episode.id)}
                          className={`${ACTION_CLASS} text-ink`}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <EpisodeButton
                      busy={busy}
                      episodeId={episode.id}
                      control="title"
                      onClick={() => startRename(episode)}
                      className={TITLE_BUTTON_CLASS}
                    >
                      {episode.title ? (
                        episode.title
                      ) : (
                        <span className="text-muted">(untitled)</span>
                      )}
                      <span className="sr-only">, rename episode {episode.number}</span>
                    </EpisodeButton>
                  )}
                </td>
                <td role="cell" className={CELL}>
                  <StatusTag status={episode.status} />
                </td>
                <td role="cell" className={`text-muted ${CELL}`}>
                  {episode.lastSavedAt ? (
                    <time dateTime={episode.lastSavedAt}>
                      {formatLastSaved(episode.lastSavedAt)}
                    </time>
                  ) : (
                    'Not saved yet'
                  )}
                </td>
                {/* On a phone the buttons take their own line and wrap if needed. */}
                <td role="cell" className={`basis-full ${CELL} sm:py-1.5`}>
                  <div className="-ml-2 flex flex-wrap gap-x-1 sm:whitespace-nowrap">
                    <OpenLink busy={busy} episode={episode} />
                    <EpisodeButton
                      busy={busy}
                      episodeId={episode.id}
                      control="up"
                      disabled={index === 0}
                      onClick={() => handleMove(episode, 'up')}
                      aria-label={`Move episode ${episode.number} up`}
                      className={`${ACTION_CLASS} text-accent`}
                    >
                      Up
                    </EpisodeButton>
                    <EpisodeButton
                      busy={busy}
                      episodeId={episode.id}
                      control="down"
                      disabled={index === episodes.length - 1}
                      onClick={() => handleMove(episode, 'down')}
                      aria-label={`Move episode ${episode.number} down`}
                      className={`${ACTION_CLASS} text-accent`}
                    >
                      Down
                    </EpisodeButton>
                    <EpisodeButton
                      busy={busy}
                      episodeId={episode.id}
                      control="delete"
                      onClick={() => openDelete(episode)}
                      aria-label={`Delete episode ${episode.number}`}
                      className={`${ACTION_CLASS} text-danger`}
                    >
                      Delete
                    </EpisodeButton>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget ? `Delete episode ${deleteTarget.number}?` : ''}
        message={DELETE_DIALOG_MESSAGE}
        confirmLabel="Delete"
        loading={deleting}
        loadingText="Deleting..."
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={closeDelete}
      />
    </>
  );
}
