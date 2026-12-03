import { useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import Spinner from '../components/ui/Spinner.jsx';

// Keeps private pages private (Task 3.25). The pages it guards are its child routes in
// AppRouter, shown through <Outlet />.
//   loading:        the start-up check has not answered yet, so wait instead of redirecting.
//                   A logged-in user who refreshes a private page never sees the login form.
//   anonymous/guest: send them to /login?next=<this page>, so login brings them back (Task 3.24).
//                   Exception: someone who logs out while on a private page goes to "/".
//   authenticated:  show the page.

const LOADING_TEXT = 'Checking your login…';

export default function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  // Remembers that the user was logged in while on a private page (set while rendering, as
  // React recommends, like AppLayout does). If they then log out here, they go to "/" like
  // AppLayout's logout, instead of to login: otherwise this guard would redirect to
  // /login?next=... at the same moment AppLayout sends them to "/", and the login page wins.
  const [wasAuthenticated, setWasAuthenticated] = useState(false);
  if (status === 'authenticated' && !wasAuthenticated) setWasAuthenticated(true);

  if (status === 'loading') {
    return (
      <main className="flex min-h-[50vh] flex-col items-center justify-center gap-3 bg-paper px-4 text-center text-ink">
        <Spinner size="lg" label={LOADING_TEXT} />
        {/* aria-hidden: the spinner already reads the same text to screen readers. */}
        <p aria-hidden="true">{LOADING_TEXT}</p>
      </main>
    );
  }

  if (status !== 'authenticated') {
    if (wasAuthenticated) return <Navigate to="/" replace />;
    // The page address and its query string, for example "/profile?tab=x"
    // becomes /login?next=%2Fprofile%3Ftab%3Dx.
    const next = encodeURIComponent(location.pathname + location.search);
    // replace: Back does not return to the private page, which would redirect again.
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  return <Outlet />;
}
