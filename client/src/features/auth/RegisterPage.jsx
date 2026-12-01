import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../../components/ui/Button.jsx';
import FormError from '../../components/ui/FormError.jsx';
import Input from '../../components/ui/Input.jsx';

// The sign-up screen at /register (Task 3.23), following wireframe 01 (Authentication).
// Flow: the user fills in name, email and password -> the browser checks the same rules as
// the server (Task 3.6, docs/api.md) -> register() creates the account and logs the user in
// -> the user is sent to their dashboard.
// The browser check only saves a round trip; the server still checks everything itself.

// Where a new user goes after signing up.
const AFTER_REGISTER_PATH = '/dashboard';

// Shown for 409 EMAIL_TAKEN, with the wording from the plan and the wireframe.
const EMAIL_TAKEN_MESSAGE = 'This email is already registered';

// A simple "something@something.something" check. The server does the full email check.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Checks the form with the register rules from Task 3.6.
// Returns an object of field -> message, empty when everything is fine.
function validate({ name, email, password }) {
  const errors = {};

  const trimmedName = name.trim();
  if (trimmedName.length < 2 || trimmedName.length > 60) {
    errors.name = 'Name must be 2-60 characters.';
  }

  if (!EMAIL_PATTERN.test(email.trim())) {
    errors.email = 'Enter a valid email address.';
  }

  // bcrypt only reads the first 72 bytes, so the upper limit counts UTF-8 bytes, not
  // characters (docs/api.md, I8). Urdu letters or emoji take more than one byte each.
  if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  } else if (new TextEncoder().encode(password).length > 72) {
    errors.password = 'Password is too long (at most 72 bytes).';
  }

  return errors;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // One change handler for all three fields, using each input's name attribute.
  // Editing a field clears its old error, so the message does not stay after a fix.
  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError(null);

    // Invalid input is caught here and never sent to the server.
    const errors = validate(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await register({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      });
      // register() has already stored the new user in AuthContext.
      navigate(AFTER_REGISTER_PATH, { replace: true });
    } catch (error) {
      setSubmitting(false);
      if (error.code === 'EMAIL_TAKEN') {
        setFormError(EMAIL_TAKEN_MESSAGE);
      } else if (error.code === 'VALIDATION_ERROR' && Array.isArray(error.details)) {
        // The server found a problem the browser check missed: show it under its field.
        const serverErrors = {};
        for (const detail of error.details) {
          serverErrors[detail.field] = detail.message;
        }
        setFieldErrors(serverErrors);
        setFormError(error.message);
      } else {
        // Anything else, for example 429 RATE_LIMITED or a network error, uses the
        // message the API client already made safe to show.
        setFormError(error.message);
      }
    }
  }

  return (
    <main className="flex justify-center bg-paper px-4 py-12 text-ink">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-bold">Create your account</h1>

        {/* noValidate: the checks above show the messages, not the browser's own pop-ups. */}
        <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-4">
          {/* Error banners sit above the form (wireframe 01). */}
          <FormError message={formError} />

          <Input
            label="Name"
            name="name"
            autoComplete="name"
            placeholder="2-60 characters"
            value={values.name}
            onChange={handleChange}
            error={fieldErrors.name}
          />
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={values.email}
            onChange={handleChange}
            error={fieldErrors.email}
          />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={values.password}
            onChange={handleChange}
            error={fieldErrors.password}
          />

          <Button
            type="submit"
            loading={submitting}
            loadingText="Creating account..."
            className="mt-2 w-full"
          >
            Create account
          </Button>
        </form>

        <p className="mt-4 text-center text-sm">
          <Link
            to="/login"
            className="rounded text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Already have an account? Log in
          </Link>
        </p>
      </div>
    </main>
  );
}
