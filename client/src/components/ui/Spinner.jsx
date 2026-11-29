// A small spinning circle shown while something is loading (Task 3.21).
// On its own it tells screen readers "Loading" (role="status").
// Inside a Button, pass decorative: the button already says it is busy (aria-busy),
// so the spinner is hidden from screen readers to avoid saying it twice.

const SIZES = {
  sm: 'h-4 w-4 border-2',
  md: 'h-6 w-6 border-2',
  lg: 'h-10 w-10 border-4',
};

export default function Spinner({ size = 'md', label = 'Loading', decorative = false }) {
  const circle = (
    <span
      aria-hidden="true"
      className={`inline-block animate-spin rounded-full border-current border-t-transparent ${SIZES[size] ?? SIZES.md}`}
    />
  );

  if (decorative) return circle;

  return (
    <span role="status" className="inline-flex items-center">
      {circle}
      <span className="sr-only">{label}</span>
    </span>
  );
}
