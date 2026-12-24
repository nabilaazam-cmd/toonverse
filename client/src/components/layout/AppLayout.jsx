import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../ui/Button.jsx';
import FormError from '../ui/FormError.jsx';
import GuestBanner from './GuestBanner.jsx';

// The frame around every page (Task 3.22): a header with the Toonverse name, a Discover link,
// and links that depend on who is using the app. The page itself is shown below by <Outlet />,
// and each page keeps its own <main>.
//   logged in:            Dashboard, Favorites (Task 10.14), Profile, Log out
//   visitor or guest:     Log in, Register
//   guest only:           the guest banner under the header, on every page (Task 3.27)
//   still checking (loading): no login links yet, so the wrong ones never flash

// After logging out, the user is sent here.
const AFTER_LOGOUT_PATH = '/';

const LOGOUT_ERROR = 'You are logged out on this device, but the server could not be reached.';

// NavLink sets aria-current="page" on the link for the current page; this styles it too.
function navLinkClass({ isActive }) {
  return (
    'rounded px-1 py-0.5 font-medium hover:underline ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ' +
    (isActive ? 'text-accent underline' : 'text-ink')
  );
}

export default function AppLayout() {
  const { status, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(null);

  // The logout message belongs to the page the user lands on after logging out.
  // When they move to a different page, it is cleared (checked while rendering, as React
  // recommends for state that depends on a changing value).
  const [lastPath, setLastPath] = useState(location.pathname);
  if (location.pathname !== lastPath) {
    setLastPath(location.pathname);
    if (location.pathname !== AFTER_LOGOUT_PATH) setLogoutError(null);
  }

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await logout();
    } catch {
      // logout() has already cleared the user on this device (AuthContext); only the
      // server request failed, so the user is told and stays logged out here.
      setLogoutError(LOGOUT_ERROR);
    } finally {
      setLoggingOut(false);
      navigate(AFTER_LOGOUT_PATH);
    }
  }

  const showVisitorLinks = status === 'anonymous' || status === 'guest';

  return (
    <>
      <header className="border-b border-ink/10 bg-paper text-ink">
        {/* flex-wrap: on a phone the links move under the name instead of overflowing. */}
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
          <Link
            to="/"
            className="rounded font-lettering text-2xl font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Toonverse
          </Link>

          <nav aria-label="Main" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            {/* end: Discover is only "current" on "/" itself, not on every page. */}
            <NavLink to="/" end className={navLinkClass}>
              Discover
            </NavLink>

            {status === 'authenticated' && (
              <>
                <NavLink to="/dashboard" className={navLinkClass}>
                  Dashboard
                </NavLink>
                <NavLink to="/favorites" className={navLinkClass}>
                  Favorites
                </NavLink>
                <NavLink to="/profile" className={navLinkClass}>
                  Profile
                </NavLink>
                <Button
                  variant="secondary"
                  loading={loggingOut}
                  loadingText="Logging out..."
                  onClick={handleLogout}
                >
                  Log out
                </Button>
              </>
            )}

            {showVisitorLinks && (
              <>
                <NavLink to="/login" className={navLinkClass}>
                  Log in
                </NavLink>
                <NavLink to="/register" className={navLinkClass}>
                  Register
                </NavLink>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Directly below the header on every page a guest opens (Task 3.27). */}
      {status === 'guest' && <GuestBanner />}

      {logoutError && (
        <div className="mx-auto max-w-5xl px-4 pt-3">
          <FormError message={logoutError} />
        </div>
      )}

      <Outlet />
    </>
  );
}
