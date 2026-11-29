import { useId } from 'react';

// A labelled text field (Task 3.21). Every field in Toonverse forms uses it.
// label: always shown, and linked to the field so clicking it focuses the field.
// hint:  short help under the field, for example "2-60 characters".
// error: the problem with this field, shown in red, for example a VALIDATION_ERROR detail.
// multiline: shows a <textarea> instead, for longer text such as the profile bio.
// Screen readers read the hint and the error with the field (aria-describedby), and
// aria-invalid tells them when the field has an error.

export default function Input({
  label,
  hint,
  error,
  multiline = false,
  rows = 4,
  id,
  className = '',
  ...rest
}) {
  // useId gives every field a unique id, so labels never point at the wrong field.
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  const fieldProps = {
    ...rest,
    id: fieldId,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
    className:
      'w-full rounded border px-3 py-2 text-sm text-ink ' +
      'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ' +
      'disabled:opacity-60 ' +
      (error ? 'border-danger' : 'border-muted'),
  };

  return (
    <div className={`flex w-full flex-col gap-1 ${className}`}>
      <label htmlFor={fieldId} className="text-sm font-medium text-ink">
        {label}
      </label>
      {multiline ? <textarea rows={rows} {...fieldProps} /> : <input {...fieldProps} />}
      {hint && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
