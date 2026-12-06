import { Link } from 'react-router';

// A "not found" page (Task 4.13), shown in place of a page whose item does not exist, for
// example a series that is missing, belongs to someone else, or has a badly formatted id.
// The API answers all of these the same way (docs/api.md), so the page never says which one
// it was. The episode workspace (Task 4.16) can use it for a foreign or missing episode.
// title:     the heading, for example "Series not found".
// message:   one short line under it.
// backTo:    where the link goes; backLabel: its text.
// The layout follows the 403 page in AdminRoute (Task 3.25).

export default function NotFound({
  title = 'Page not found',
  message = "This page doesn't exist.",
  backTo = '/',
  backLabel = 'Back to Discover',
}) {
  return (
    <main className="flex justify-center bg-paper px-4 py-12 text-ink">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-4 text-muted">{message}</p>
        {/* A link, not a button, because it opens another page. Styled as the secondary Button. */}
        <Link
          to={backTo}
          className="mt-6 inline-flex items-center justify-center rounded border border-ink bg-paper px-4 py-2 text-sm font-semibold text-ink hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {backLabel}
        </Link>
      </div>
    </main>
  );
}
