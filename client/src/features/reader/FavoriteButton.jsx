import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { addFavorite, listFavorites, removeFavorite } from '../../api/favorites.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../../components/ui/Button.jsx';
import FormError from '../../components/ui/FormError.jsx';
import Modal from '../../components/ui/Modal.jsx';

// The Favorite button on the series reader page and the Reader view (Task 10.14, wireframe 09).
// seriesId: the series it saves.
//
// Who sees what (Task 185 decisions F4 and F5):
//   logged in:          "☆ Favorite" or "★ Favorited" (aria-pressed says which). The state comes
//                       from the user's favorites list (GET /api/favorites), because the API has
//                       no "is this a favorite?" route. Pressing it adds or removes the favorite
//                       and waits for the answer; if that fails, the state stays as it was and a
//                       short message says so.
//   visitor or guest:   pressing it opens a "Log in to save favorites" window with Log in (which
//                       comes back to this page), Register and Cancel. Nothing is sent.
//   still checking (loading): the button is shown disabled.
//
// In FYP 1 mock mode favorites live in memory only, so they are gone after a page reload; the
// button never says that they are kept (decision F10).

const UPDATE_ERROR = "Couldn't update your favorites. Try again.";
const CHECK_ERROR = "Couldn't check your favorites.";

const DIALOG_LINK_CLASS =
  'inline-flex items-center justify-center rounded px-4 py-2 text-sm font-semibold ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

function Label({ favorited }) {
  return (
    <>
      <span aria-hidden="true">{favorited ? '★' : '☆'}</span> {favorited ? 'Favorited' : 'Favorite'}
    </>
  );
}

export default function FavoriteButton({ seriesId }) {
  const { status, user } = useAuth();

  if (status === 'authenticated') {
    // key: another user or series starts afresh, so an old answer is never shown.
    return <SignedInFavoriteButton key={`${user?.id}:${seriesId}`} seriesId={seriesId} />;
  }
  return <SignedOutFavoriteButton loading={status === 'loading'} />;
}

function SignedInFavoriteButton({ seriesId }) {
  // favorited: null until the list has answered.
  const [favorited, setFavorited] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    listFavorites().then(
      ({ favorites }) => {
        if (active) setFavorited(favorites.some((item) => item.series.id === seriesId));
      },
      () => {
        if (!active) return;
        // Adding again is harmless (docs/api.md), so the button can still be used.
        setFavorited(false);
        setError(CHECK_ERROR);
      },
    );
    return () => {
      active = false;
    };
  }, [seriesId]);

  async function handleClick() {
    setSaving(true);
    setError(null);
    try {
      if (favorited) {
        await removeFavorite(seriesId);
        setFavorited(false);
      } else {
        await addFavorite(seriesId);
        setFavorited(true);
      }
    } catch {
      setError(UPDATE_ERROR);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant="secondary"
        aria-pressed={favorited === true}
        disabled={favorited === null}
        loading={saving}
        loadingText={favorited ? 'Removing...' : 'Saving...'}
        onClick={handleClick}
      >
        <Label favorited={favorited === true} />
      </Button>
      {error && <FormError message={error} />}
    </div>
  );
}

function SignedOutFavoriteButton({ loading }) {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  // After logging in, the login page brings the user back to this page (Task 3.24).
  const next = encodeURIComponent(location.pathname + location.search);

  return (
    <>
      <Button
        variant="secondary"
        aria-haspopup="dialog"
        disabled={loading}
        onClick={() => setOpen(true)}
      >
        <Label favorited={false} />
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Log in to save favorites"
        description="Favorites belong to your account. Log in or register to save this series."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Link
              to="/register"
              className={`${DIALOG_LINK_CLASS} border border-ink bg-paper text-ink hover:bg-ink/5`}
            >
              Register
            </Link>
            <Link
              to={`/login?next=${next}`}
              className={`${DIALOG_LINK_CLASS} bg-ink text-paper hover:bg-ink/90`}
            >
              Log in
            </Link>
          </>
        }
      />
    </>
  );
}
