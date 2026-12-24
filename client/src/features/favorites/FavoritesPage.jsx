import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { listFavorites } from '../../api/favorites.js';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import FormError from '../../components/ui/FormError.jsx';
import Spinner from '../../components/ui/Spinner.jsx';

// The Favorites page at /favorites (Task 10.14): the series the logged-in user has marked with
// the Favorite button, newest favorite first (GET /api/favorites). The route is inside
// ProtectedRoute (Task 185 decision F6), so guests are sent to the login page first.
//
// Each entry shows the series title (a link to the series reader), its creator, the latest
// episode and how many episodes are published (decision F8). Favorites are removed with the
// Favorite button on the series pages, not here.
//
// States: loading, empty ("No favorites yet." with a link to Discover), error ("Try again"
// loads again), and the list. In FYP 1 mock mode the list lives in memory only, so it is
// empty again after a page reload (decision F10).

const LOAD_ERROR_MESSAGE = "Couldn't load your favorites.";

const LINK_CLASS =
  'rounded hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 ' +
  'focus-visible:outline-accent';

function latestText(episode) {
  return episode.title ? `Ep. ${episode.number}, ${episode.title}` : `Ep. ${episode.number}`;
}

export default function FavoritesPage() {
  // status: 'loading' | 'ready' | 'error'.
  const [status, setStatus] = useState('loading');
  const [favorites, setFavorites] = useState([]);
  // Changing this number runs the loading effect again ("Try again").
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    listFavorites().then(
      (loaded) => {
        if (!active) return;
        setFavorites(loaded.favorites);
        setStatus('ready');
      },
      () => {
        if (active) setStatus('error');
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

  return (
    <main className="bg-paper px-4 py-8 text-ink">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-bold">Favorites</h1>

        {status === 'loading' && (
          <div className="flex justify-center py-10 text-muted">
            <Spinner size="lg" label="Loading your favorites" />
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

        {status === 'ready' && favorites.length === 0 && (
          <EmptyState
            className="mt-6"
            message="No favorites yet."
            description="Press Favorite on a series to find it here."
            action={
              <Link to="/" className={`${LINK_CLASS} font-semibold text-accent`}>
                Browse Discover
              </Link>
            }
          />
        )}

        {status === 'ready' && favorites.length > 0 && (
          // One column on a phone, more on wider screens (decision F8).
          <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {favorites.map((item) => (
              <li key={item.series.id}>
                <article className="flex h-full flex-col rounded border border-ink/15 p-4">
                  <h2 className="text-lg font-bold break-words">
                    <Link
                      to={`/read/series/${encodeURIComponent(item.series.id)}`}
                      className={LINK_CLASS}
                    >
                      {item.series.title}
                    </Link>
                  </h2>
                  <p className="mt-1 text-sm text-muted">by {item.creator.name}</p>
                  <p className="mt-3 text-sm break-words">
                    Latest: {latestText(item.latestEpisode)}
                  </p>
                  <p className="text-sm text-muted">
                    {item.publishedCount === 1
                      ? '1 published episode'
                      : `${item.publishedCount} published episodes`}
                  </p>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
