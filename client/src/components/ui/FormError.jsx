// Shows a problem with the whole form (Task 3.21), for example
// "This email is already registered" (409) or "Invalid email or password" (401).
// Pass either error (an ApiRequestError, or any object with a message) or message (plain text).
// Nothing is shown when there is no message. role="alert" makes screen readers read it out
// as soon as it appears.

export default function FormError({ error, message, className = '' }) {
  const text = message ?? (typeof error === 'string' ? error : error?.message);
  if (!text) return null;

  return (
    <div
      role="alert"
      className={`rounded border border-danger bg-danger/10 px-3 py-2 text-sm text-danger ${className}`}
    >
      {text}
    </div>
  );
}
