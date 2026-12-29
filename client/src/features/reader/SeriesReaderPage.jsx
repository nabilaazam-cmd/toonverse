import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { getReadSeries } from '../../api/read.js';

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

export default function SeriesReaderPage() {
  const { seriesId } = useParams();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    getReadSeries(seriesId).then(
      (result) => {
        if (!active) return;

        setData(result);
        setLoading(false);
        setError(null);
      },
      (requestError) => {
        if (!active) return;

        setError(requestError);
        setLoading(false);
        setData(null);
      },
    );

    return () => {
      active = false;
    };
  }, [seriesId, attempt]);

  function handleRetry() {
    setLoading(true);
    setError(null);
    setData(null);
    setAttempt((current) => current + 1);
  }

  if (loading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-[#FFFAF6]">
        <p role="status" className="text-lg text-[#33241D]">
          Loading series...
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center bg-[#FFFAF6] px-4 text-center">
        <h1 className="text-2xl font-bold text-[#33241D]">
          Unable to load series
        </h1>

        <p role="alert" className="mt-3 text-[#66554D]">
          {error.message || 'Something went wrong. Please try again.'}
        </p>

        <button
          type="button"
          onClick={handleRetry}
          className="mt-5 rounded-lg bg-[#EF6C4A] px-6 py-3 font-semibold text-white hover:bg-[#D95C3D]"
        >
          Try again
        </button>

        <Link to="/" className="mt-4 text-[#A94E36] underline">
          Back to Discover
        </Link>
      </main>
    );
  }

  if (!data || !data.episodes?.length) {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center bg-[#FFFAF6] px-4 text-center">
        <h1 className="text-2xl font-bold text-[#33241D]">
          No published episodes
        </h1>

        <p className="mt-3 text-[#66554D]">
          This series has no published episodes yet.
        </p>

        <Link
          to="/"
          className="mt-5 rounded-lg bg-[#EF6C4A] px-6 py-3 font-semibold text-white"
        >
          Back to Discover
        </Link>
      </main>
    );
  }

  const { series, episodes } = data;

  return (
    <main className="min-h-screen bg-[#FFFAF6] px-4 py-8 text-[#33241D]">
      <div className="mx-auto max-w-4xl">
        <Link
          to="/"
          className="inline-block font-medium text-[#A94E36] hover:underline"
        >
          &larr; Back to Discover
        </Link>

        <section className="mt-6 rounded-2xl bg-[#FBE5D8] p-6 sm:p-8">
          <h1 className="text-3xl font-bold sm:text-4xl">
            {series.title}
          </h1>

          {series.description && (
            <p className="mt-4 leading-7 text-[#66554D]">
              {series.description}
            </p>
          )}

          <p className="mt-5 text-sm text-[#66554D]">
            Created by{' '}
            <span className="font-semibold text-[#33241D]">
              {series.creator?.name || 'Unknown creator'}
            </span>
          </p>

          <p className="mt-2 text-sm font-medium">
            {episodes.length}{' '}
            {episodes.length === 1
              ? 'published episode'
              : 'published episodes'}
          </p>
        </section>

        <section className="mt-8">
          <h2 className="text-2xl font-bold">Episodes</h2>

          <div className="mt-5 space-y-4">
            {episodes.map((episode) => (
              <article
                key={episode.id}
                className="flex flex-col gap-4 rounded-xl border border-[#EED8CC] bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-semibold text-[#A94E36]">
                    Episode {episode.number}
                  </p>

                  <h3 className="mt-1 text-lg font-bold">
                    {episode.title}
                  </h3>

                  <p className="mt-2 text-sm text-[#806E64]">
                    Published {formatPublishedDate(episode.publishedAt)}
                  </p>
                </div>

                <Link
                  to={`/read/episodes/${encodeURIComponent(episode.id)}`}
                  className="inline-block rounded-lg bg-[#EF6C4A] px-5 py-3 text-center font-semibold text-white hover:bg-[#D95C3D]"
                >
                  Read episode
                </Link>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}