import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../../components/ui/Button.jsx';
import FormError from '../../components/ui/FormError.jsx';
import Input from '../../components/ui/Input.jsx';

// The sign-in screen at /login (Task 3.24), following wireframe 01 (Authentication).
// Flow: the user types their email and password -> the browser checks that both are filled
// in -> login() checks them and logs the user in -> the user goes back to the page they came
// from (?next=...), or to their dashboard.
// Login has no length rules on purpose, so existing accounts can always log in (docs/api.md, I8).
//
// "Continue as guest" (Task 3.27, D1): below the form, after an "or" divider. It calls
// continueAsGuest() (browser only, no server record, nothing stored) and opens Discover.
// It is shown only to visitors and guests: a logged-in user who pressed it would still have
// a live session, and a refresh would log them back in.
// Wireframe 01 also shows "Continue as guest" on the Register page. The approved Task 3.27
// scope puts it on the Login page only, so the Register page does not have it.

// Where the user goes when there is no safe ?next= page to return to.
const DEFAULT_AFTER_LOGIN_PATH = '/dashboard';

// Where "Continue as guest" goes: always Discover. ?next= is ignored, because it usually
// points to a private page (for example /dashboard) that would send the guest back here.
const GUEST_START_PATH = '/';

// Messages from the plan and wireframe 01, matched on the error code.
const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';
const SUSPENDED_MESSAGE = 'This account is suspended. You cannot log in.';
const RATE_LIMITED_MESSAGE = 'Too many attempts. Please wait a minute and try again.';

// Returns the ?next= value only when it is a page on this site, otherwise the dashboard.
// This stops a link such as /login?next=https://evil.example from sending users elsewhere
// after they log in (an "open redirect").
//   accepted: "/profile", "/series/abc?tab=notes"
//   rejected: missing, "https://...", "//evil.example", "/\evil.example", "profile"
function safeNextPath(next) {
  if (typeof next !== 'string' || !next.startsWith('/')) return DEFAULT_AFTER_LOGIN_PATH;
  if (next.startsWith('//') || next.startsWith('/\\')) return DEFAULT_AFTER_LOGIN_PATH;
  // Browsers read "\" as "/" and drop tabs and line breaks inside addresses, which could turn
  // a value into "//other-site", so any backslash or control character is refused.
  for (const char of next) {
    const code = char.charCodeAt(0);
    if (char === '\\' || code < 0x20 || code === 0x7f) return DEFAULT_AFTER_LOGIN_PATH;
  }
  // Last check: the browser itself must agree the address stays on this site.
  try {
    const url = new URL(next, window.location.origin);
    if (url.origin !== window.location.origin) return DEFAULT_AFTER_LOGIN_PATH;
    // Returning to /login itself would leave this form stuck on "Logging in...". React Router
    // decodes "%6C" to "l" when matching, so decode first; a malformed "%" throws (caught below).
    const decodedPath = decodeURIComponent(url.pathname).replace(/\/+$/, '').toLowerCase();
    if (decodedPath === '/login') return DEFAULT_AFTER_LOGIN_PATH;
  } catch {
    return DEFAULT_AFTER_LOGIN_PATH;
  }
  return next;
}

// Login only needs both fields filled in (the server's login rules, Task 3.11).
// Returns an object of field -> message, empty when everything is fine.
function validate({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = 'Email is required.';
  if (!password) errors.password = 'Password is required.';
  return errors;
}

export default function LoginPage() {
  const { login, status, continueAsGuest } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [values, setValues] = useState({ email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // One change handler for both fields, using each input's name attribute.
  // Editing a field clears its old error, so the message does not stay after a fix.
  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  // replace: the Back button does not return to the login form.
  function handleContinueAsGuest() {
    continueAsGuest();
    navigate(GUEST_START_PATH, { replace: true });
  }

  // Hidden while the start-up check is loading and for logged-in users (see the top comment).
  const showGuestOption = status === 'anonymous' || status === 'guest';

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError(null);

    // Empty fields are caught here and never sent to the server.
    const errors = validate(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      // The password is sent exactly as typed; only the email is trimmed.
      await login({ email: values.email.trim(), password: values.password });
      // login() has already stored the user in AuthContext. replace: the Back button does
      // not return to the login form after a successful login.
      navigate(safeNextPath(searchParams.get('next')), { replace: true });
    } catch (error) {
      setSubmitting(false);
      if (error.code === 'INVALID_CREDENTIALS') {
        // The same message for a wrong email or a wrong password (Task 3.10).
        setFormError(INVALID_CREDENTIALS_MESSAGE);
      } else if (error.code === 'ACCOUNT_SUSPENDED') {
        setFormError(SUSPENDED_MESSAGE);
      } else if (error.code === 'RATE_LIMITED' || error.status === 429) {
        setFormError(RATE_LIMITED_MESSAGE);
      } else if (error.code === 'VALIDATION_ERROR' && Array.isArray(error.details)) {
        // The server found a problem the browser check missed: show it under its field.
        const serverErrors = {};
        for (const detail of error.details) {
          serverErrors[detail.field] = detail.message;
        }
        setFieldErrors(serverErrors);
        setFormError(error.message);
      } else {
        // Anything else, for example a network error, uses the message the API client
        // already made safe to show.
        setFormError(error.message);
      }
    }
  }

  return (
    <main className="flex justify-center bg-paper px-4 py-12 text-ink">
      <div className="w-full max-w-sm">
        <p className="text-center font-lettering text-2xl font-bold">Toonverse</p>
        <h1 className="mt-6 text-2xl font-bold">Log in</h1>

        {/* noValidate: the checks above show the messages, not the browser's own pop-ups. */}
        <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-4">
          {/* Error banners sit above the form (wireframe 01). */}
          <FormError message={formError} />

          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={values.email}
            onChange={handleChange}
            error={fieldErrors.email}
          />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Your password"
            value={values.password}
            onChange={handleChange}
            error={fieldErrors.password}
          />

          <Button
            type="submit"
            loading={submitting}
            loadingText="Logging in..."
            className="mt-2 w-full"
          >
            Log in
          </Button>
        </form>

        <p className="mt-4 text-center text-sm">
          <Link
            to="/register"
            className="rounded text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            No account? Register
          </Link>
        </p>

        {showGuestOption && (
          <>
            {/* The "or" divider from wireframe 01. The lines are decoration only. */}
            <div className="mt-6 flex items-center gap-3 text-sm text-muted">
              <span aria-hidden="true" className="h-px flex-1 bg-ink/15" />
              or
              <span aria-hidden="true" className="h-px flex-1 bg-ink/15" />
            </div>
            {/* Disabled while logging in, so a login and a guest choice cannot overlap. */}
            <Button
              variant="secondary"
              onClick={handleContinueAsGuest}
              disabled={submitting}
              className="mt-4 w-full"
            >
              Continue as guest
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
