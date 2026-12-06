import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

// Short pop-up messages such as "Series created" (Task 4.9, wireframes 03 and 04).
// ToastProvider wraps the whole app (main.jsx); any component then calls useToast():
//
//   const { showToast } = useToast();
//   showToast('Series created', { type: 'success' });
//
// type:     'success' (green), 'info' (blue) or 'error' (red), the wireframe colours.
// duration: optional, in milliseconds; otherwise TOAST_DURATIONS below.
//
// A toast stays while the pointer is over it or keyboard focus is inside it. When both have
// left, its timer starts again at the full duration, so nobody loses a message half-read.
// Every toast also has a Dismiss button.
//
// The toasts are rendered on document.body, outside <div id="root">: while a Modal is open,
// #root is inert, and toasts inside it could not be dismissed or read out.

export const TOAST_DURATIONS = {
  success: 4000,
  info: 4000,
  error: 6000,
};

// When a fourth toast arrives, the oldest one is removed.
const MAX_TOASTS = 3;

const TYPE_STYLES = {
  success: 'border-green-600 bg-green-50 text-green-900',
  info: 'border-accent bg-blue-50 text-ink',
  error: 'border-danger bg-red-50 text-danger',
};

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  // Each toast gets its own number, so the right one is removed.
  const nextId = useRef(1);

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((message, { type = 'info', duration } = {}) => {
    const safeType = TOAST_DURATIONS[type] ? type : 'info';
    const id = nextId.current;
    nextId.current += 1;
    const toast = { id, message, type: safeType, duration: duration ?? TOAST_DURATIONS[safeType] };
    setToasts((current) => [...current, toast].slice(-MAX_TOASTS));
    return id;
  }, []);

  // useMemo keeps the same object between renders, so components using useToast() do not
  // re-render every time a toast appears.
  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(<ToastArea toasts={toasts} onDismiss={dismissToast} />, document.body)}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const toast = useContext(ToastContext);
  if (toast === null) {
    throw new Error('useToast() must be used inside <ToastProvider>.');
  }
  return toast;
}

// Bottom-centre on a phone, bottom-right from the sm breakpoint. It is always on the page,
// even when empty: screen readers only announce a live region that already exists.
// z-50 keeps toasts above a Modal's backdrop (z-40) from the sm breakpoint; on a phone the
// full-screen Modal (z-60) covers them, so its buttons stay tappable, and they are still read
// out because this live region stays on the page. pointer-events-none lets clicks pass
// through the empty strip to the page; each toast turns them back on.
function ToastArea({ toasts, onDismiss }) {
  return (
    <div
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-4 sm:left-auto sm:justify-end"
    >
      <ul className="flex w-full max-w-sm flex-col gap-2 sm:w-96">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </ul>
    </div>
  );
}

function ToastItem({ toast, onDismiss }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;

  // While paused there is no timer. When `paused` turns false, this effect runs again and
  // starts a new timer with the full duration.
  useEffect(() => {
    if (paused) return undefined;
    const timer = setTimeout(() => onDismiss(toast.id), toast.duration);
    return () => clearTimeout(timer);
  }, [paused, toast.id, toast.duration, onDismiss]);

  // Moving focus between controls inside the toast is not "leaving" it.
  function handleBlur(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  }

  return (
    <li
      // Errors are read out at once (like FormError); other toasts are read politely by the
      // live region around them.
      role={toast.type === 'error' ? 'alert' : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={handleBlur}
      className={`pointer-events-auto flex items-start justify-between gap-3 rounded border px-4 py-3 text-sm shadow ${TYPE_STYLES[toast.type]}`}
    >
      <p>{toast.message}</p>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => onDismiss(toast.id)}
        className="rounded px-1 text-lg leading-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        ×
      </button>
    </li>
  );
}
