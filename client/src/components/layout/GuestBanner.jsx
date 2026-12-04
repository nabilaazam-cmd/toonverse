import { Link } from 'react-router';

// The notice every guest sees under the header (Task 3.27, wireframe 01 "What a guest sees").
// AppLayout shows it only while the auth status is 'guest', so it appears on every guest page.
// Guest work is never saved (D1), so the banner says so and links to Register.
// Amber is the wireframe's "warning" colour; Tailwind's built-in amber classes are used
// instead of a new theme token.
// It is a labelled <aside>, not role="alert": a screen reader can find it, but it is not
// read out again on every page change.

export default function GuestBanner() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-3">
      {/* flex-wrap: on a phone the text wraps and the Register link stays visible (D5 note). */}
      <aside
        aria-label="Guest mode"
        className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded border border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900"
      >
        <p>You are browsing as a guest. Your work is not saved.</p>
        <p>
          Register to save and publish.{' '}
          <Link
            to="/register"
            className="rounded font-semibold underline hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Register
          </Link>
        </p>
      </aside>
    </div>
  );
}
