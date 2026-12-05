import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AuthProvider } from '../../context/AuthContext.jsx';
import { ApiRequestError } from '../../api/client.js';
import { me, register } from '../../api/auth.js';
import RegisterPage from './RegisterPage.jsx';

// Tests for the Register page (Task 3.28): validation messages, the loading button and
// server errors. The auth API module is replaced by test functions, so no request leaves the
// test. The real AuthProvider is used, so the page talks to the same register() as in the app.
vi.mock('../../api/auth.js', () => ({
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  me: vi.fn(),
}));

// Renders the Register page at /register and waits for the start-up check (me()) to finish,
// so every test starts with a visitor who is not logged in.
async function renderRegisterPage() {
  render(
    <MemoryRouter initialEntries={['/register']}>
      <AuthProvider>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
  // Lets the rejected me() call finish and React apply the 'anonymous' status.
  await act(async () => {});
  expect(me).toHaveBeenCalledTimes(1);
}

function nameField() {
  return screen.getByLabelText('Name');
}

function emailField() {
  return screen.getByLabelText('Email');
}

function passwordField() {
  return screen.getByLabelText('Password');
}

function submitButton(name = 'Create account') {
  return screen.getByRole('button', { name });
}

function type(field, value) {
  fireEvent.change(field, { target: { value } });
}

// The text that screen readers read with a field: its error message (aria-describedby).
function describedText(field) {
  const ids = field.getAttribute('aria-describedby');
  if (!ids) return '';
  return ids
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ');
}

function fillForm({ name, email, password }) {
  type(nameField(), name);
  type(emailField(), email);
  type(passwordField(), password);
}

async function submitValidForm() {
  fillForm({ name: 'Ayesha Khan', email: 'new.user@example.com', password: 'a-good-password' });
  fireEvent.click(submitButton());
}

beforeEach(() => {
  vi.resetAllMocks();
  // Nobody is logged in when the app starts (401 from GET /api/auth/me).
  me.mockRejectedValue(
    new ApiRequestError({
      status: 401,
      code: 'UNAUTHENTICATED',
      message: 'Please log in to continue.',
    }),
  );
});

describe('RegisterPage validation', () => {
  it('shows a message for every field when the form is empty and does not call the API', async () => {
    await renderRegisterPage();

    fireEvent.click(submitButton());

    expect(screen.getByText('Name must be 2-60 characters.')).toBeTruthy();
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
    expect(screen.getByText('Password must be at least 8 characters.')).toBeTruthy();
    for (const field of [nameField(), emailField(), passwordField()]) {
      expect(field.getAttribute('aria-invalid')).toBe('true');
    }
    expect(register).not.toHaveBeenCalled();
  });

  it('rejects a 1-character name, an incomplete email and a 7-character password', async () => {
    await renderRegisterPage();

    fillForm({ name: 'A', email: 'ayesha@', password: '1234567' });
    fireEvent.click(submitButton());

    expect(describedText(nameField())).toBe('Name must be 2-60 characters.');
    expect(describedText(emailField())).toBe('Enter a valid email address.');
    expect(describedText(passwordField())).toBe('Password must be at least 8 characters.');
    expect(register).not.toHaveBeenCalled();
  });

  it('rejects a name longer than 60 characters', async () => {
    await renderRegisterPage();

    fillForm({ name: 'a'.repeat(61), email: 'new.user@example.com', password: 'a-good-password' });
    fireEvent.click(submitButton());

    expect(describedText(nameField())).toBe('Name must be 2-60 characters.');
    expect(register).not.toHaveBeenCalled();
  });

  it('rejects a password longer than 72 bytes even when it has enough characters', async () => {
    await renderRegisterPage();

    // 19 emoji: 38 characters in JavaScript, but 76 bytes in UTF-8 (4 bytes each).
    fillForm({ name: 'Ayesha Khan', email: 'new.user@example.com', password: '😀'.repeat(19) });
    fireEvent.click(submitButton());

    expect(describedText(passwordField())).toBe('Password is too long (at most 72 bytes).');
    expect(register).not.toHaveBeenCalled();
  });

  it('clears a field message when the user types in that field', async () => {
    await renderRegisterPage();

    fireEvent.click(submitButton());
    type(nameField(), 'Ay');

    expect(screen.queryByText('Name must be 2-60 characters.')).toBeNull();
    expect(nameField().getAttribute('aria-invalid')).toBeNull();
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
  });
});

describe('RegisterPage loading state', () => {
  it('shows "Creating account..." and disables the button while the request is running', async () => {
    // A request that never answers, so the page stays in its loading state.
    register.mockReturnValue(new Promise(() => {}));
    await renderRegisterPage();

    await submitValidForm();

    const button = await screen.findByRole('button', { name: 'Creating account...' });
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByRole('button', { name: 'Create account' })).toBeNull();
    expect(register).toHaveBeenCalledTimes(1);
  });
});

describe('RegisterPage server errors', () => {
  it('shows "This email is already registered" for 409 EMAIL_TAKEN', async () => {
    register.mockRejectedValue(
      new ApiRequestError({ status: 409, code: 'EMAIL_TAKEN', message: 'Server wording' }),
    );
    await renderRegisterPage();

    await submitValidForm();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('This email is already registered');
    // The form can be sent again.
    const button = submitButton();
    expect(button.disabled).toBe(false);
    expect(button.getAttribute('aria-busy')).toBeNull();
  });

  it('shows server VALIDATION_ERROR details under their fields', async () => {
    register.mockRejectedValue(
      new ApiRequestError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Some fields are not valid.',
        details: [{ field: 'name', message: 'Name contains characters that are not allowed.' }],
      }),
    );
    await renderRegisterPage();

    await submitValidForm();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Some fields are not valid.');
    expect(nameField().getAttribute('aria-invalid')).toBe('true');
    expect(describedText(nameField())).toBe('Name contains characters that are not allowed.');
  });

  it.each([
    {
      label: '429 RATE_LIMITED',
      error: {
        status: 429,
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
      },
    },
    {
      label: 'a network error',
      error: {
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Could not reach the server. Check your connection and try again.',
      },
    },
  ])('shows the error message for $label', async ({ error }) => {
    register.mockRejectedValue(new ApiRequestError(error));
    await renderRegisterPage();

    await submitValidForm();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(error.message);
    expect(submitButton().disabled).toBe(false);
  });
});
