import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import Button from './Button.jsx';
import EmptyState from './EmptyState.jsx';

// Tests for EmptyState (Task 4.9), using the wording from the wireframes.
describe('EmptyState', () => {
  it('shows the message and description', () => {
    render(
      <EmptyState message="You have no series yet." description="A series holds your episodes." />,
    );

    expect(screen.getByText('You have no series yet.')).toBeTruthy();
    expect(screen.getByText('A series holds your episodes.')).toBeTruthy();
  });

  it('shows a ready-made button action, and its click works', () => {
    const onCreate = vi.fn();
    render(
      <EmptyState
        message="You have no series yet."
        action={<Button onClick={onCreate}>Create your first series</Button>}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Create your first series' }));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it('shows a link action unchanged', () => {
    render(<EmptyState message="No favorites yet." action={<a href="/">Browse Discover</a>} />);

    expect(screen.getByRole('link', { name: 'Browse Discover' }).getAttribute('href')).toBe('/');
  });

  it('shows no button when there is no action', () => {
    render(<EmptyState message="Nothing published yet." />);

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('hides the icon from screen readers', () => {
    render(<EmptyState message="Nothing published yet." icon={<span>📚</span>} />);

    expect(screen.getByText('📚').parentElement.getAttribute('aria-hidden')).toBe('true');
  });
});
