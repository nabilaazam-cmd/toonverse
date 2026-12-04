import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import FormError from './FormError.jsx';

// Smoke test for the client test setup (Task 1.19): it proves that Vitest, jsdom and
// React Testing Library work together by rendering a real component.
describe('FormError', () => {
  it('shows the message as an alert', () => {
    render(<FormError message="Invalid email or password" />);

    // getByRole fails the test if there is no element with role="alert".
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toBe('Invalid email or password');
  });
});
