import { Link, Outlet } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import FormError from '../components/ui/FormError.jsx';

// Shows admin pages only to admins (Task 3.25). It sits inside ProtectedRoute in AppRouter,
// so the user is always logged in here; ProtectedRoute has already sent everyone else to
// login. Logged-in non-admins see the 403 page from wireframe 11 (Admin).
// This only hides the pages: the server checks the admin role on every admin request (D5).

const ACCESS_DENIED_MESSAGE = 'Access denied (403). This area is for admins only.';

export default function AdminRoute() {
  const { user } = useAuth();

  if (user?.role === 'admin') return <Outlet />;

  return (
    <main className="flex justify-center bg-paper px-4 py-12 text-ink">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-bold">Access denied</h1>
        {/* The red error banner used for other errors (wireframe 11). */}
        <FormError message={ACCESS_DENIED_MESSAGE} className="mt-4" />
        {/* A link, not a button, because it opens another page. Styled as the secondary Button. */}
        <Link
          to="/"
          className="mt-4 inline-flex items-center justify-center rounded border border-ink bg-paper px-4 py-2 text-sm font-semibold text-ink hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Back to Discover
        </Link>
      </div>
    </main>
  );
}
