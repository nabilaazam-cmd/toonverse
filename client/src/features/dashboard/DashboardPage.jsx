import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { listMySeries } from '../../api/series.js';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import FormError from '../../components/ui/FormError.jsx';
import Spinner from '../../components/ui/Spinner.jsx';

// The creator's dashboard at /dashboard (Task 4.11), following wireframe 03 (Dashboard).
// It lists the logged-in user's series from GET /api/series/mine (listMySeries, Task 4.10),
// in the order the API returns them (the page never sorts them itself).
// States: loading, populated (series cards), empty ("Create your first series") and error
// ("Try again" loads the list again).
// Each card shows the title, the episode count, when the series was last updated, and one link:
//   - "Continue: Episode N" to the episode's notes, when the API gives a lastEditedEpisode;
//   - "Open series" to the series page, when it has episodes but none has been saved yet;
//   - "Add the first episode" to the series page, when it has no episodes.
// "+ New series" and "Create your first series" are shown disabled: the Create Series modal
// comes in Task 4.12 (Task 089), which turns them on.
// ProtectedRoute (Task 3.25) only shows this page to a logged-in user.

const LOAD_ERROR_MESSAGE = "Couldn't load your series.";

const LINK_CLASS =
  'inline-flex items-center justify-center rounded border border-ink bg-paper px-4 py-2 ' +
  'text-sm font-semibold text-ink hover:bg-ink/5 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// Turns an ISO date into the short wording of wireframe 03: "just now", "5 minutes ago",
// "2 hours ago", "yesterday", "3 days ago", and after a week a date such as "12 Nov"
// (with the year when it is not this year). A date in the future (a clock difference) counts
// as "just now".
function formatUpdated(isoDate, now = new Date()) {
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
  const days = Math.floor(elapsed / DAY);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;

  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

// The one link a card shows (see the list at the top of this file).
function cardAction(series) {
  if (series.lastEditedEpisode) {
    return {
      to: `/episodes/${encodeURIComponent(series.lastEditedEpisode.id)}/notes`,
      label: `Continue: Episode ${series.lastEditedEpisode.number}`,
    };
  }
  const seriesPath = `/series/${encodeURIComponent(series.id)}`;
  if (series.episodeCount > 0) return { to: seriesPath, label: 'Open series' };
  return { to: seriesPath, label: 'Add the first episode' };
}

function SeriesCard({ series }) {
  const titleId = `series-title-${series.id}`;
  const action = cardAction(series);
  const episodes = `${series.episodeCount} ${series.episodeCount === 1 ? 'episode' : 'episodes'}`;

  return (
    <li className="flex flex-col gap-4 rounded border border-ink/15 p-5">
      <div>
        <h2 id={titleId} className="text-lg font-bold break-words">
          {series.title}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {episodes} · Updated{' '}
          <time dateTime={series.updatedAt}>{formatUpdated(series.updatedAt)}</time>
        </p>
      </div>
      {/* aria-describedby: screen readers hear which series a "Continue" link belongs to. */}
      <Link to={action.to} aria-describedby={titleId} className={`${LINK_CLASS} self-start`}>
        {action.label}
      </Link>
    </li>
  );
}

export default function DashboardPage() {
  // status: 'loading' | 'ready' | 'error'. Starts as loading because the list loads at once.
  const [status, setStatus] = useState('loading');
  const [series, setSeries] = useState([]);
  // Changing this number runs the loading effect again ("Try again").
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // active turns false when the page closes (or a newer load starts), so a late answer
    // never updates a page that is no longer shown.
    let active = true;
    listMySeries().then(
      (list) => {
        if (!active) return;
        setSeries(list);
        setStatus('ready');
      },
      () => {
        if (!active) return;
        setStatus('error');
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  function handleRetry() {
    setStatus('loading');
    setAttempt((current) => current + 1);
  }

  const hasSeries = status === 'ready' && series.length > 0;

  return (
    <main className="bg-paper px-4 py-12 text-ink">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-3xl font-bold">My series</h1>
          {/* Disabled until the Create Series modal exists (Task 4.12). Full width on a phone. */}
          {hasSeries && (
            <Button disabled className="w-full sm:w-auto">
              + New series
            </Button>
          )}
        </div>

        <div className="mt-8">
          {status === 'loading' && (
            <div className="flex justify-center py-10 text-muted">
              <Spinner size="lg" label="Loading your series" />
            </div>
          )}

          {status === 'error' && (
            <div className="flex flex-col items-start gap-3">
              <FormError message={LOAD_ERROR_MESSAGE} className="w-full" />
              <Button variant="secondary" onClick={handleRetry}>
                Try again
              </Button>
            </div>
          )}

          {status === 'ready' && series.length === 0 && (
            <EmptyState
              message="You have no series yet."
              action={<Button disabled>Create your first series</Button>}
            />
          )}

          {hasSeries && (
            <ul className="grid gap-4 md:grid-cols-2">
              {series.map((item) => (
                <SeriesCard key={item.id} series={item} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
