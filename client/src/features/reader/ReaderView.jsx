import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { getReadEpisode } from '../../api/read.js';
import Button from '../../components/ui/Button.jsx';
import FormError from '../../components/ui/FormError.jsx';
import NotFound from '../../components/ui/NotFound.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import FavoriteButton from './FavoriteButton.jsx';

// The Reader view at /read/episodes/:episodeId (Task 10.11), following wireframe 09 ("Episode
// reader"). It loads one published episode (GET /api/read/episodes/:episodeId) and shows its
// panel images one under another, full width up to 800 px, with "< Back to series" above and
// "< Previous" and "Next >" below.
//
// The page is public: guests can read, so the route is outside ProtectedRoute. It works at
// phone width: the images shrink to the screen width and keep their shape.
//
// Images load lazily (loading="lazy"), so a long episode only fetches the panels near the
// screen. Each image keeps a little height before it loads, so lazy loading can tell which
// panels are near the screen.
//
// Previous and Next go to the nearest published episode before and after this one; the API
// already skips drafts and unpublished episodes. When there is none in a direction, that
// button is shown disabled ("Previous is disabled on the first episode", wireframe 09).
//
// States: loading, not available, error ("Try again" loads again), and the episode itself.
// Not available: the API answers a missing, draft or unpublished episode with 404 and a badly
// formatted id with 400; all of these show "Episode not available", which never says which.
// The Favorite button beside the heading saves the episode's series (Task 10.14).

const LOAD_ERROR_MESSAGE = "Couldn't load this episode.";
const NOT_AVAILABLE_MESSAGE = "This episode doesn't exist, or it isn't published.";

const BACK_LINK_CLASS =
  'inline-flex items-center gap-1 rounded text-sm text-accent hover:underline ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

// A link that looks like the secondary Button (as in NotFound).
const NAV_LINK_CLASS =
  'inline-flex items-center justify-center gap-2 rounded border border-ink bg-paper px-4 py-2 ' +
  'text-sm font-semibold text-ink hover:bg-ink/5 focus-visible:outline-2 ' +
  'focus-visible:outline-offset-2 focus-visible:outline-accent';

// A missing, draft or unpublished episode, or a badly formatted id (see the top of this file).
function isNotAvailable(error) {
  return error?.code === 'NOT_FOUND' || error?.code === 'VALIDATION_ERROR';
}

// "Ep. 1 · The First Night", or "Ep. 1" when the episode has no title.
export function episodeHeading(episode) {
  return episode.title ? `Ep. ${episode.number} · ${episode.title}` : `Ep. ${episode.number}`;
}

export default function ReaderView() {
  const { episodeId } = useParams();
  // key: opening another episode (Previous or Next) starts the page afresh.
  return <ReaderContent key={episodeId} episodeId={episodeId} />;
}

function ReaderContent({ episodeId }) {
  // status: 'loading' | 'ready' | 'notAvailable' | 'error'.
  const [status, setStatus] = useState('loading');
  const [data, setData] = useState(null);
  // Changing this number runs the loading effect again ("Try again").
  const [attempt, setAttempt] = useState(0);

  // A new episode starts at the top of the page. Without this, pressing Next at the bottom of
  // one episode would open the next one already scrolled to its end.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    // active turns false when the page closes (or a newer load starts), so a late answer
    // never updates a page that is no longer shown.
    let active = true;
    getReadEpisode(episodeId).then(
      (loaded) => {
        if (!active) return;
        setData(loaded);
        setStatus('ready');
      },
      (error) => {
        if (!active) return;
        setStatus(isNotAvailable(error) ? 'notAvailable' : 'error');
      },
    );
    return () => {
      active = false;
    };
  }, [episodeId, attempt]);

  function handleRetry() {
    setStatus('loading');
    setAttempt((current) => current + 1);
  }

  if (status === 'notAvailable') {
    return <NotFound title="Episode not available" message={NOT_AVAILABLE_MESSAGE} />;
  }

  return (
    <main className="bg-paper py-6 text-ink">
      <div className="mx-auto w-full max-w-[800px]">
        {/* Before the episode has loaded its title is not known, so screen readers get a plain
            "Episode" heading instead; sr-only keeps it off the screen. */}
        {(status === 'loading' || status === 'error') && <h1 className="sr-only">Episode</h1>}

        {status === 'loading' && (
          <div className="flex justify-center py-10 text-muted">
            <Spinner size="lg" label="Loading the episode" />
          </div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-start gap-3 px-4">
            <FormError message={LOAD_ERROR_MESSAGE} className="w-full" />
            <Button variant="secondary" onClick={handleRetry}>
              Try again
            </Button>
          </div>
        )}

        {status === 'ready' && <EpisodeReader {...data} />}
      </div>
    </main>
  );
}

function EpisodeReader({ episode, images, previousEpisodeId, nextEpisodeId }) {
  return (
    <>
      <div className="px-4">
        <Link to={`/read/series/${encodeURIComponent(episode.series)}`} className={BACK_LINK_CLASS}>
          <span aria-hidden="true">&lt;</span> Back to series
        </Link>
        {/* The Favorite button saves this episode's series (Task 10.14); it sits beside the
            heading, as in wireframe 09, and wraps under it on a phone. */}
        <div className="mt-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <h1 className="min-w-0 text-2xl font-bold break-words">{episodeHeading(episode)}</h1>
          <FavoriteButton seriesId={episode.series} />
        </div>
      </div>

      {/* The panels, one under another with no gaps, as a webcomic is read. */}
      <div className="mt-4">
        {images.length === 0 && (
          <p className="px-4 text-muted">This episode has no panels to show.</p>
        )}
        {images.map((src, index) => (
          <img
            // The list never changes while it is shown, so the position is a stable key.
            key={index}
            src={src}
            alt={`Panel ${index + 1} of ${images.length}`}
            loading="lazy"
            decoding="async"
            className="block h-auto min-h-24 w-full bg-ink/5"
          />
        ))}
      </div>

      <nav aria-label="Episodes" className="mt-6 flex justify-between gap-4 px-4">
        <EpisodeLink episodeId={previousEpisodeId}>
          <span aria-hidden="true">&lt;</span> Previous
        </EpisodeLink>
        <EpisodeLink episodeId={nextEpisodeId}>
          Next <span aria-hidden="true">&gt;</span>
        </EpisodeLink>
      </nav>
    </>
  );
}

// A link to another episode, or a disabled button when there is no episode that way.
function EpisodeLink({ episodeId, children }) {
  if (!episodeId) {
    return (
      <Button variant="secondary" disabled>
        {children}
      </Button>
    );
  }
  return (
    <Link to={`/read/episodes/${encodeURIComponent(episodeId)}`} className={NAV_LINK_CLASS}>
      {children}
    </Link>
  );
}
