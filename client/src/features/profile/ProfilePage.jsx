import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { changePassword, updateProfile } from '../../api/users.js';
import Button from '../../components/ui/Button.jsx';
import FormError from '../../components/ui/FormError.jsx';
import Input from '../../components/ui/Input.jsx';

// The profile screen at /profile (Task 3.26), following wireframe 02 (Profile).
// It has two separate forms, each with its own loading, error and success state:
//   ProfileForm:  change the name and bio (email, role and premium status are read-only).
//   PasswordForm: change the password, which needs the current password.
// The browser checks the same rules as the server (docs/api.md) only to save a round trip;
// the server still checks everything itself. Payment history (P2) belongs to Task 11.20.
// ProtectedRoute (Task 3.25) only shows this page to a logged-in user, so user is never null.

const NAME_MESSAGE = 'Name must be 2-60 characters.';
const BIO_MESSAGE = 'Bio can be at most 300 characters.';
const BIO_MAX = 300;
const PROFILE_SAVED_MESSAGE = 'Profile saved.';
const PROFILE_FAILED_MESSAGE = "Couldn't save your profile. Try again.";

const CURRENT_PASSWORD_REQUIRED_MESSAGE = 'Current password is required.';
const WRONG_PASSWORD_MESSAGE = 'Current password is incorrect.';
const PASSWORD_SHORT_MESSAGE = 'Password must be at least 8 characters.';
const PASSWORD_LONG_MESSAGE = 'Password is too long (at most 72 bytes).';
const PASSWORD_UPDATED_MESSAGE = 'Password updated.';
const PASSWORD_FAILED_MESSAGE = "Couldn't update your password. Try again.";

// A short green message after a successful save (wireframe 02, "State: saved").
// role="status" makes screen readers read it out politely.
function SuccessMessage({ message }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className="rounded border border-green-700 bg-green-50 px-3 py-2 text-sm text-green-800"
    >
      {message}
    </div>
  );
}

// Checks the profile form with the rules of PATCH /api/users/me.
// Returns an object of field -> message, empty when everything is fine.
function validateProfile({ name, bio }) {
  const errors = {};
  const trimmedName = name.trim();
  if (trimmedName.length < 2 || trimmedName.length > 60) errors.name = NAME_MESSAGE;
  if (bio.length > BIO_MAX) errors.bio = BIO_MESSAGE;
  return errors;
}

// Checks the password form with the rules of PATCH /api/users/me/password.
// The current password has no length rule (docs/api.md, I8): it only has to be filled in.
function validatePassword({ currentPassword, newPassword }) {
  const errors = {};
  if (!currentPassword) errors.currentPassword = CURRENT_PASSWORD_REQUIRED_MESSAGE;
  // bcrypt only reads the first 72 bytes, so the upper limit counts UTF-8 bytes (I8).
  if (newPassword.length < 8) {
    errors.newPassword = PASSWORD_SHORT_MESSAGE;
  } else if (new TextEncoder().encode(newPassword).length > 72) {
    errors.newPassword = PASSWORD_LONG_MESSAGE;
  }
  return errors;
}

// Turns a server VALIDATION_ERROR into field -> message. Fields listed in fieldMessages use
// the wireframe's wording; any other field keeps the server's message.
function serverFieldErrors(error, fieldMessages) {
  const errors = {};
  for (const detail of error.details) {
    errors[detail.field] = fieldMessages[detail.field] ?? detail.message;
  }
  return errors;
}

function ProfileForm() {
  const { user, updateUser } = useAuth();

  const [values, setValues] = useState({ name: user.name, bio: user.bio ?? '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [saving, setSaving] = useState(false);

  // Editing a field clears its old error, so the message does not stay after a fix.
  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError(null);
    setSuccess(null);

    const errors = validateProfile(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      const updatedUser = await updateProfile({ name: values.name.trim(), bio: values.bio });
      // Keeps the rest of the app (AuthContext) in step with the saved profile.
      updateUser(updatedUser);
      setValues({ name: updatedUser.name, bio: updatedUser.bio ?? '' });
      setSuccess(PROFILE_SAVED_MESSAGE);
    } catch (error) {
      if (error.code === 'VALIDATION_ERROR' && Array.isArray(error.details)) {
        // The server found a problem the browser check missed: show it under its field.
        setFieldErrors(serverFieldErrors(error, { name: NAME_MESSAGE, bio: BIO_MESSAGE }));
      } else {
        setFormError(PROFILE_FAILED_MESSAGE);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded border border-ink/15 p-6">
      <h1 className="text-2xl font-bold">Your profile</h1>

      {/* noValidate: the checks above show the messages, not the browser's own pop-ups. */}
      <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-4">
        <FormError message={formError} />
        <SuccessMessage message={success} />

        <Input
          label="Name"
          name="name"
          autoComplete="name"
          value={values.name}
          onChange={handleChange}
          error={fieldErrors.name}
        />
        {/* readOnly, not disabled: the email can still be selected and read by screen readers.
            The className greys out only this field (wireframe 02); Input itself is unchanged. */}
        <Input
          label="Email"
          name="email"
          type="email"
          value={user.email}
          readOnly
          hint="Cannot be changed."
          className="[&_input]:bg-ink/5 [&_input]:text-muted"
        />
        {/* No maxLength: a longer bio shows the error message instead of being cut silently. */}
        <Input
          label="Bio"
          name="bio"
          multiline
          rows={4}
          value={values.bio}
          onChange={handleChange}
          hint={`${values.bio.length} / ${BIO_MAX}`}
          error={fieldErrors.bio}
        />

        <Button type="submit" loading={saving} loadingText="Saving..." className="mt-2 w-full">
          Save profile
        </Button>
      </form>

      <p className="mt-4 text-sm">Plan: {user.isPremium ? 'Premium' : 'Free'}</p>
      <p className="mt-1 text-xs text-muted">
        Only name and bio can be edited here. Email, role and premium status are read-only.
      </p>
    </section>
  );
}

function PasswordForm() {
  const [values, setValues] = useState({ currentPassword: '', newPassword: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [saving, setSaving] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError(null);
    setSuccess(null);

    const errors = validatePassword(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      await changePassword(values);
      // 204 No Content: show a short message and clear both fields (wireframe 02).
      setValues({ currentPassword: '', newPassword: '' });
      setSuccess(PASSWORD_UPDATED_MESSAGE);
    } catch (error) {
      if (error.code === 'WRONG_PASSWORD') {
        setFieldErrors({ currentPassword: WRONG_PASSWORD_MESSAGE });
      } else if (error.code === 'VALIDATION_ERROR' && Array.isArray(error.details)) {
        setFieldErrors(
          serverFieldErrors(error, {
            currentPassword: CURRENT_PASSWORD_REQUIRED_MESSAGE,
            newPassword: PASSWORD_SHORT_MESSAGE,
          }),
        );
      } else {
        setFormError(PASSWORD_FAILED_MESSAGE);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded border border-ink/15 p-6">
      <h2 className="text-2xl font-bold">Change password</h2>

      <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-4">
        <FormError message={formError} />
        <SuccessMessage message={success} />

        <Input
          label="Current password"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          placeholder="Your current password"
          value={values.currentPassword}
          onChange={handleChange}
          error={fieldErrors.currentPassword}
        />
        <Input
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={values.newPassword}
          onChange={handleChange}
          error={fieldErrors.newPassword}
        />

        <Button type="submit" loading={saving} loadingText="Saving..." className="mt-2 w-full">
          Update password
        </Button>
      </form>
    </section>
  );
}

export default function ProfilePage() {
  return (
    <main className="bg-paper px-4 py-12 text-ink">
      {/* Side by side on wider screens; stacked (profile first) on a phone (wireframe 02, D5). */}
      <div className="mx-auto grid max-w-5xl items-start gap-8 md:grid-cols-2">
        <ProfileForm />
        <PasswordForm />
      </div>
    </main>
  );
}
