import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import AppLayout from './AppLayout.jsx';

// The header links that depend on who is using the app (Task 3.22), including the Favorites
// link added for logged-in users in Task 10.14 (Task 185 decision F7).
vi.mock('../../context/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}));

function renderLayout(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="*" element={<p>Page</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

function headerLinkNames() {
  return within(screen.getByRole('navigation', { name: 'Main' }))
    .queryAllByRole('link')
    .map((link) => link.textContent);
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('AppLayout header links', () => {
  it('shows Dashboard, Favorites and Profile to a logged-in user', () => {
    useAuth.mockReturnValue({ status: 'authenticated', logout: vi.fn() });
    renderLayout();

    expect(headerLinkNames()).toEqual(['Discover', 'Dashboard', 'Favorites', 'Profile']);
    const favorites = screen.getByRole('link', { name: 'Favorites' });
    expect(favorites.getAttribute('href')).toBe('/favorites');
  });

  it('marks Favorites as the current page on /favorites', () => {
    useAuth.mockReturnValue({ status: 'authenticated', logout: vi.fn() });
    renderLayout('/favorites');

    expect(screen.getByRole('link', { name: 'Favorites' }).getAttribute('aria-current')).toBe(
      'page',
    );
  });

  it.each(['anonymous', 'guest'])('has no Favorites link for status "%s"', (status) => {
    useAuth.mockReturnValue({ status, logout: vi.fn() });
    renderLayout();

    expect(headerLinkNames()).toEqual(['Discover', 'Log in', 'Register']);
  });

  it('has no Favorites link while the login check is still running', () => {
    useAuth.mockReturnValue({ status: 'loading', logout: vi.fn() });
    renderLayout();

    expect(headerLinkNames()).toEqual(['Discover']);
  });
});
