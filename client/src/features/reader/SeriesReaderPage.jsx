import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { getReadSeries } from '../../api/read.js';
import Button from '../../components/ui/Button.jsx';
import FormError from '../../components/ui/FormError.jsx';
import NotFound from '../../components/ui/NotFound.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import FavoriteButton from './FavoriteButton.jsx';

// The series reader page at /read/series/:seriesId (Task 10.10), following wireframe 09
// ("Series reader"). Readers see the series title, its creator, the description and the
// published episodes, so they can pick one. It loads GET /api/read/series/:seriesId.
//
// The page is public: guests can open it, so the route is outside ProtectedRoute.
//
// Only published episodes are shown, in number order. The API (or the FYP 1 mock in
// mocks/seriesMocks.js) already leaves out drafts and unpublished episodes, so this page never
// receives them and lists the episodes in the order they arrive.
//
// States: loading, not found, error ("Try again" loads again), and the page itself.
// Not found: the API answers a missing series, a series with no published episode (S12) and a
// badly formatted id (400 VALIDATION_ERROR) the same way here, so the page never says which.
//
// Each episode row is a link to the Reader view at /read/episodes/:episodeId (Task 10.11,
// decision E4). The Favorite button next to the title saves the series (Task 10.14).

const LOAD_ERROR_MESSAGE = "Couldn't load this series.";
const NOT_FOUND_MESSAGE = "This series doesn't exist, or it isn't published.";

// A missing or unpublished series, or a badly formatted id (see the top of this file).
function isNotFound(error) {
  return error?.code === 'NOT_FOUND' || error?.code === 'VALIDATION_ERROR';
}

// "13 Nov", as in wireframe 09. An unreadable date shows nothing.
const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

export function formatEpisodeDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : DATE_FORMAT.format(date);
}

export default function SeriesReaderPage() {
  const { seriesId } = useParams();
  // key: opening another series starts the page afresh, so nothing of the old one is shown.
  return <SeriesReaderContent key={seriesId} seriesId={seriesId} />;
}

function SeriesReaderContent({ seriesId }) {
  // status: 'loading' | 'ready' | 'notFound' | 'error'.
  const [status, setStatus] = useState('loading');
  const [data, setData] = useState(null);
  // Changing this number runs the loading effect again ("Try again").
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // active turns false when the page closes (or a newer load starts), so a late answer
    // never updates a page that is no longer shown.
    let active = true;
    getReadSeries(seriesId).then(
      (loaded) => {
        if (!active) return;
        setData(loaded);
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
    return <NotFound title="Series not found" message={NOT_FOUND_MESSAGE} />;
  }

  return (
    <main className="bg-paper px-4 py-8 text-ink">
      <div className="mx-auto max-w-3xl">
        {/* Before the series has loaded its title is not known, so screen readers get a plain
            "Series" heading instead; sr-only keeps it off the screen. */}
        {(status === 'loading' || status === 'error') && <h1 className="sr-only">Series</h1>}

        {status === 'loading' && (
          <div className="flex justify-center py-10 text-muted">
            <Spinner size="lg" label="Loading the series" />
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

        {status === 'ready' && <SeriesDetails series={data.series} episodes={data.episodes} />}
      </div>
    </main>
  );
}

function SeriesDetails({ series, episodes }) {
  return (
    <>
      {/* The Favorite button sits next to the title (Task 10.14, wireframe 09); on a phone it
          wraps under it. */}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold break-words">{series.title}</h1>
          <p className="mt-1 text-muted">by {series.creator.name}</p>
        </div>
        <FavoriteButton seriesId={series.id} />
      </div>
      {series.description && (
        <p className="mt-4 break-words whitespace-pre-line">{series.description}</p>
      )}

      <section aria-labelledby="reader-episodes-heading" className="mt-8">
        <h2 id="reader-episodes-heading" className="text-xl font-bold">
          Episodes
        </h2>
        <ol className="mt-3 divide-y divide-ink/10 border-y border-ink/10">
          {episodes.map((episode) => (
            <li key={episode.id}>
              <Link
                to={`/read/episodes/${encodeURIComponent(episode.id)}`}
                className="flex items-baseline gap-4 py-3 hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span className="w-16 shrink-0 font-semibold">Ep. {episode.number}</span>
                <span className="min-w-0 flex-1 break-words">
                  {episode.title || <span className="text-muted">(untitled)</span>}
                </span>
                <time dateTime={episode.publishedAt} className="shrink-0 text-sm text-muted">
                  {formatEpisodeDate(episode.publishedAt)}
                </time>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
