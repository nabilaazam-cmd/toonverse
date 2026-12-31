import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import CanvasEditor from './CanvasEditor.jsx';
import { createEmptyScene } from './utils/scene.js';

// The canvas sandbox at /sandbox (Task 6.22, wireframe 06): anyone can try the canvas editor without an
// account. The page is public, so its route is outside ProtectedRoute.
//
// The drawing is kept only in this page's state, so it is gone when the user leaves or reloads. That is on
// purpose (D1): guest drawings are never saved or recovered. Do not add saving or recovery drafts here; the
// Draw step of an episode is the place for work that is kept.
//
// The notice is always shown. The Register link is only for people without an account. While the login is
// still being checked (status 'loading') there is no link yet, so it never flashes for a logged-in user.
// A guest also sees the GuestBanner, which AppLayout shows on every page.
export default function SandboxPage() {
  const { status } = useAuth();
  const [scene, setScene] = useState(() => createEmptyScene());
  const showRegisterLink = status === 'anonymous' || status === 'guest';

  return (
    <main className="bg-paper px-4 py-8 text-ink">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-xl font-bold">Canvas sandbox</h1>

        {/* The same amber "warning" look as the GuestBanner. */}
        <aside
          aria-label="Sandbox notice"
          className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded border border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900"
        >
          <p>Sandbox: your drawing is not saved. It is lost when you leave this page.</p>
          {showRegisterLink && (
            <Link
              to="/register"
              className="rounded font-semibold underline hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Register to save
            </Link>
          )}
        </aside>

        <div className="mt-6">
          <CanvasEditor scene={scene} onChange={setScene} />
        </div>
      </div>
    </main>
  );
}
