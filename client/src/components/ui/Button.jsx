import Spinner from './Spinner.jsx';

// The button used across Toonverse (Task 3.21).
// variant: 'primary' (dark, the main action, as in the wireframes), 'secondary' (white, other
// actions) or 'danger' (red, for deleting).
// loading: shows a spinner and loadingText (for example "Creating account..."), and disables the
// button so a form cannot be sent twice.
// type is "button" unless a form passes type="submit", so a button never submits by accident.

const BASE =
  'inline-flex items-center justify-center gap-2 rounded px-4 py-2 text-sm font-semibold ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ' +
  'disabled:cursor-not-allowed disabled:opacity-60';

const VARIANTS = {
  primary: 'bg-ink text-paper hover:bg-ink/90',
  secondary: 'border border-ink bg-paper text-ink hover:bg-ink/5',
  danger: 'bg-danger text-paper hover:bg-danger/90',
};

export default function Button({
  variant = 'primary',
  type = 'button',
  loading = false,
  loadingText,
  disabled = false,
  className = '',
  children,
  ...rest
}) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${BASE} ${VARIANTS[variant] ?? VARIANTS.primary} ${className}`}
    >
      {loading && <Spinner size="sm" decorative />}
      <span>{loading && loadingText ? loadingText : children}</span>
    </button>
  );
}
