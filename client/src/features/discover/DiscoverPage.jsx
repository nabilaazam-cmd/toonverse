import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getDiscoverSeries } from '../../api/read.js';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import FormError from '../../components/ui/FormError.jsx';
import Spinner from '../../components/ui/Spinner.jsx';

const PAGE_SIZE = 12;

function formatPublishedDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export default function DiscoverPage() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    getDiscoverSeries({ page: 1, limit: PAGE_SIZE }).then(
      (result) => {
        if (!active) return;
        setItems(result.items);
        setPage(result.page);
        setHasMore(result.hasMore);
        setLoading(false);
      },
      (requestError) => {
        if (!active) return;
        setError(requestError);
        setLoading(false);
      },
    );

    return () => {
      active = false;
    };
  }, [attempt]);

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    setError(null);

    try {
      const result = await getDiscoverSeries({
        page: page + 1,
        limit: PAGE_SIZE,
      });
      setItems((current) => [...current, ...result.items]);
      setPage(result.page);
      setHasMore(result.hasMore);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoadingMore(false);
    }
  }

  function handleRetry() {
    if (items.length === 0) {
      setLoading(true);
      setError(null);
      setAttempt((current) => current + 1);
    } else {
      loadMore();
    }
  }

  return (
    <main className="min-h-screen bg-[#FFFAF6] text-[#33241D]">
      <section className="bg-[#FBE5D8] px-4 py-14 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-[#EF6C4A]">
            Welcome to ToonVerse
          </p>
          <div className="max-w-3xl">
            <h1 className="font-lettering text-4xl font-bold leading-tight sm:text-6xl">
              Discover your next favourite story.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-[#59443A] sm:text-lg">
              Explore webcomics, meet new creators, and find stories
              worth reading. Your next adventure starts here.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button type="button" disabled className="bg-[#EF6C4A] text-white hover:bg-[#EF6C4A]">
                Create a comic · Coming soon
              </Button>
              {/* Shown to everyone: drawing without an account (Task 6.22). */}
              <Link
                to="/sandbox"
                className="rounded border border-[#33241D] bg-white px-4 py-2 text-sm font-semibold hover:bg-[#FFFAF6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#33241D]"
              >
                Try the canvas (sandbox)
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-widest text-[#EF6C4A]">
            Explore
          </p>
          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
            Discover webcomics
          </h2>
          <p className="mt-2 text-sm text-[#725E53]">
            Stories from the ToonVerse community.
          </p>
        </div>

        {loading && items.length === 0 && (
          <div className="flex justify-center py-16">
            <Spinner size="lg" label="Loading webcomics..." />
          </div>
        )}

        {error && items.length === 0 && !loading && (
          <div className="mx-auto max-w-xl space-y-4">
            <FormError
              error={error}
              message="We couldn't load the webcomics. Please try again."
            />
            <Button onClick={handleRetry}>Try again</Button>
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <EmptyState
            message="No webcomics yet"
            description="Published stories will appear here. Please check back soon."
          />
        )}

        {items.length > 0 && (
          <>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <article
                  key={item.series.id}
                  className="flex h-full flex-col rounded-xl border border-[#EAD8CD] bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                >
                  <div className="mb-4 flex h-28 items-center justify-center rounded-lg bg-[#FBE5D8]">
                    <span
                      aria-hidden="true"
                      className="font-lettering text-4xl font-bold text-[#EF6C4A]"
                    >
                      {item.series.title?.charAt(0)?.toUpperCase() || 'T'}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold">
                    {/* Opens the series reader (Task 10.10). */}
                    <Link
                      to={`/read/series/${encodeURIComponent(item.series.id)}`}
                      className="rounded hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EF6C4A]"
                    >
                      {item.series.title}
                    </Link>
                  </h3>
                  {item.series.description && (
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#725E53]">
                      {item.series.description}
                    </p>
                  )}
                  <div className="mt-auto space-y-2 pt-5 text-sm">
                    <p>
                      <span className="font-semibold">Creator:</span>{' '}
                      {item.creator.name}
                    </p>
                    <p>
                      <span className="font-semibold">Latest:</span>{' '}
                      {item.latestEpisode.title}
                    </p>
                    <p>
                      <span className="font-semibold">Episodes:</span>{' '}
                      {item.publishedCount} published
                    </p>
                    <p className="text-xs text-[#8A7569]">
                      {formatPublishedDate(item.latestEpisode.publishedAt)}
                    </p>
                  </div>
                </article>
              ))}
            </div>

            {error && (
              <div className="mx-auto mt-8 max-w-xl space-y-4">
                <FormError
                  error={error}
                  message="More webcomics couldn't be loaded. Please try again."
                />
                <Button onClick={handleRetry}>Retry loading</Button>
              </div>
            )}

            {hasMore && !error && (
              <div className="mt-10 flex justify-center">
                <Button
                  onClick={loadMore}
                  loading={loadingMore}
                  loadingText="Loading..."
                  disabled={loadingMore}
                  className="bg-[#EF6C4A] text-white hover:bg-[#D95B3B]"
                >
                  Load more
                </Button>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}