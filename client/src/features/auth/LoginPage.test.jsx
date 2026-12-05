import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AuthProvider } from '../../context/AuthContext.jsx';
import { ApiRequestError } from '../../api/client.js';
import { login, me } from '../../api/auth.js';
import LoginPage from './LoginPage.jsx';

// Tests for the Login page (Task 3.28): validation messages, the loading button and server
// errors. The auth API module is replaced by test functions, so no request leaves the test.
// The real AuthProvider is used, so the page talks to the same login() as in the app.
vi.mock('../../api/auth.js', () => ({
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  me: vi.fn(),
}));

// Renders the Login page at /login and waits for the start-up check (me()) to finish, so
// every test starts with a visitor who is not logged in.
async function renderLoginPage() {
  render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
  // Lets the rejected me() call finish and React apply the 'anonymous' status.
  await act(async () => {});
  expect(me).toHaveBeenCalledTimes(1);
}

function emailField() {
  return screen.getByLabelText('Email');
}

function passwordField() {
  return screen.getByLabelText('Password');
}

function submitButton(name = 'Log in') {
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

async function submitValidForm() {
  type(emailField(), 'ayesha@example.com');
  type(passwordField(), 'demo-password-1');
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

describe('LoginPage validation', () => {
  it('shows both required-field messages and does not call the API', async () => {
    await renderLoginPage();

    fireEvent.click(submitButton());

    expect(screen.getByText('Email is required.')).toBeTruthy();
    expect(screen.getByText('Password is required.')).toBeTruthy();
    expect(emailField().getAttribute('aria-invalid')).toBe('true');
    expect(passwordField().getAttribute('aria-invalid')).toBe('true');
    expect(describedText(emailField())).toBe('Email is required.');
    expect(describedText(passwordField())).toBe('Password is required.');
    expect(login).not.toHaveBeenCalled();
  });

  it('shows only the message for the field that is missing', async () => {
    await renderLoginPage();

    type(emailField(), 'ayesha@example.com');
    fireEvent.click(submitButton());

    expect(screen.queryByText('Email is required.')).toBeNull();
    expect(emailField().getAttribute('aria-invalid')).toBeNull();
    expect(screen.getByText('Password is required.')).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });

  it('treats an email of only spaces as missing', async () => {
    await renderLoginPage();

    type(emailField(), '   ');
    type(passwordField(), 'demo-password-1');
    fireEvent.click(submitButton());

    expect(screen.getByText('Email is required.')).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });

  it('clears a field message when the user types in that field', async () => {
    await renderLoginPage();

    fireEvent.click(submitButton());
    type(emailField(), 'a');

    expect(screen.queryByText('Email is required.')).toBeNull();
    expect(emailField().getAttribute('aria-invalid')).toBeNull();
    expect(screen.getByText('Password is required.')).toBeTruthy();
  });
});

describe('LoginPage loading state', () => {
  it('shows "Logging in..." and disables the button while the request is running', async () => {
    // A request that never answers, so the page stays in its loading state.
    login.mockReturnValue(new Promise(() => {}));
    await renderLoginPage();

    await submitValidForm();

    const button = await screen.findByRole('button', { name: 'Logging in...' });
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByRole('button', { name: 'Log in' })).toBeNull();
    expect(login).toHaveBeenCalledTimes(1);
  });
});

describe('LoginPage server errors', () => {
  // Each error the API can give, and the message the page must show for it.
  it.each([
    {
      label: '401 INVALID_CREDENTIALS',
      error: { status: 401, code: 'INVALID_CREDENTIALS', message: 'Server wording' },
      shown: 'Invalid email or password',
    },
    {
      label: '403 ACCOUNT_SUSPENDED',
      error: { status: 403, code: 'ACCOUNT_SUSPENDED', message: 'Server wording' },
      shown: 'This account is suspended. You cannot log in.',
    },
    {
      label: '429 RATE_LIMITED',
      error: { status: 429, code: 'RATE_LIMITED', message: 'Server wording' },
      shown: 'Too many attempts. Please wait a minute and try again.',
    },
    {
      label: 'a network error',
      error: {
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Could not reach the server. Check your connection and try again.',
      },
      shown: 'Could not reach the server. Check your connection and try again.',
    },
  ])('shows the right message for $label', async ({ error, shown }) => {
    login.mockRejectedValue(new ApiRequestError(error));
    await renderLoginPage();

    await submitValidForm();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(shown);
    // The form can be sent again.
    const button = submitButton();
    expect(button.disabled).toBe(false);
    expect(button.getAttribute('aria-busy')).toBeNull();
  });

  it('shows server VALIDATION_ERROR details under their fields', async () => {
    login.mockRejectedValue(
      new ApiRequestError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Some fields are not valid.',
        details: [{ field: 'email', message: 'Email must be a valid email address.' }],
      }),
    );
    await renderLoginPage();

    await submitValidForm();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Some fields are not valid.');
    expect(screen.getByText('Email must be a valid email address.')).toBeTruthy();
    expect(emailField().getAttribute('aria-invalid')).toBe('true');
    expect(describedText(emailField())).toBe('Email must be a valid email address.');
  });
});
