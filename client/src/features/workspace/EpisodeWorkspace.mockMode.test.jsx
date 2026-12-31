import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { login, logout, register } from '../../mocks/authMocks.js';
import { resetSeriesMocks } from '../../mocks/seriesMocks.js';
import { resetNotesMocks } from '../../mocks/notesMocks.js';
import { ToastProvider } from '../../components/ui/Toast.jsx';
import DashboardPage from '../dashboard/DashboardPage.jsx';
import EpisodeWorkspace, { EpisodeWorkspaceRedirect, STEPS } from './EpisodeWorkspace.jsx';

// The FYP 1 checks of Task 4.16 ("Each step URL loads", "A foreign episode shows not found")
// against the mock series and episode modules in client/src/mocks/ (Issue #21 D8), with the
// real dashboard and no backend. The mock answers someone else's episode with 404 NOT_FOUND,
// as the real API does; the real server check is FYP 2 work.
vi.mock('../../mocks/mockMode.js', () => ({ USE_MOCKS: true }));

// jsdom has no canvas to draw on, so a stand-in takes the place of the canvas editor in the Draw step.
// The real editor is tested in features/canvas.
vi.mock('../canvas/CanvasEditor.jsx', () => ({
  default: ({ scene }) => <p>Canvas editor, {scene.width} pixels wide</p>,
}));

// Episode 1 of Moonlit Bakery, owned by the demo user Ayesha (seriesMocks.js). It is the
// series' last saved episode, so the dashboard shows "Continue: Episode 1" for it.
const MOONLIT_EPISODE_1 = '6730f3e6f7a8b9c0d1e2f3a4';
const MOONLIT = '6730f2c4d5e6f7a8b9c0d1e2';

function LocationDisplay() {
  return <p data-testid="location">{useLocation().pathname}</p>;
}

function renderApp(path) {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/series/:seriesId" element={<p>Arrived at series page</p>} />
          <Route path="/episodes/:episodeId" element={<EpisodeWorkspaceRedirect />} />
          <Route path="/episodes/:episodeId/:step" element={<EpisodeWorkspace />} />
        </Routes>
        <LocationDisplay />
      </MemoryRouter>
    </ToastProvider>,
  );
}

function location() {
  return screen.getByTestId('location').textContent;
}

function currentStep() {
  const nav = screen.getByRole('navigation', { name: 'Episode steps' });
  return within(nav)
    .getAllByRole('link')
    .find((link) => link.getAttribute('aria-current') === 'step');
}

beforeEach(async () => {
  localStorage.clear();
  resetSeriesMocks();
  resetNotesMocks();
  await login({ email: 'ayesha@example.com', password: 'demo-password-1' });
});

afterEach(async () => {
  await logout();
  localStorage.clear();
});

describe('Episode workspace with the mock series module (FYP 1)', () => {
  it.each(STEPS.map((step, index) => [step.slug, step.label, index]))(
    'the %s step address loads Ayesha’s episode',
    async (slug, label, index) => {
      renderApp(`/episodes/${MOONLIT_EPISODE_1}/${slug}`);

      // Episode 1 is untitled in the demo data.
      expect(await screen.findByRole('heading', { level: 1, name: 'Episode 1' })).toBeTruthy();
      const back = screen.getByRole('link', { name: /Back to Moonlit Bakery/ });
      expect(back.getAttribute('href')).toBe(`/series/${MOONLIT}`);
      expect(currentStep().textContent).toBe(`${index + 1}. ${label}`);
      expect(screen.getByRole('region', { name: label })).toBeTruthy();
    },
  );

  it('the dashboard’s "Continue" link opens the Notes step of that episode', async () => {
    renderApp('/dashboard');

    const continueLink = await screen.findByRole('link', { name: 'Continue: Episode 1' });
    expect(continueLink.getAttribute('href')).toBe(`/episodes/${MOONLIT_EPISODE_1}/notes`);
    fireEvent.click(continueLink);

    expect(await screen.findByRole('heading', { level: 1, name: 'Episode 1' })).toBeTruthy();
    expect(location()).toBe(`/episodes/${MOONLIT_EPISODE_1}/notes`);
    expect(currentStep().textContent).toBe('1. Notes');
    // The Notes step (Task 5.4) shows the episode's saved demo note.
    const notes = await screen.findByLabelText('Episode notes');
    expect(notes.value).toBe('Mina finds a key in the flour sack.');
  });

  it('notes saved in the Notes step are there again after visiting another step', async () => {
    renderApp(`/episodes/${MOONLIT_EPISODE_1}/notes`);

    const notes = await screen.findByLabelText('Episode notes');
    fireEvent.change(notes, { target: { value: 'Premise: Mina opens the shop at midnight.' } });
    expect(screen.getByRole('status').textContent).toBe('Unsaved changes');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/^Saved at /));

    fireEvent.click(screen.getByRole('link', { name: '2. Draw' }));
    expect(await screen.findByRole('region', { name: 'Draw' })).toBeTruthy();
    expect(screen.getByText('Canvas editor, 800 pixels wide')).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: '1. Notes' }));

    const reloaded = await screen.findByLabelText('Episode notes');
    expect(reloaded.value).toBe('Premise: Mina opens the shop at midnight.');
    expect(screen.getByRole('status').textContent).toMatch(/^Saved at /);
  });

  it('another user opening Ayesha’s episode sees "Episode not found", with none of her data', async () => {
    await logout();
    await register({
      name: 'Bilal Ahmed',
      email: `bilal-${Date.now()}@example.com`,
      password: 'another-password-1',
    });

    renderApp(`/episodes/${MOONLIT_EPISODE_1}/notes`);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Episode not found' }),
    ).toBeTruthy();
    expect(screen.queryByText('Moonlit Bakery', { exact: false })).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Episode steps' })).toBeNull();
  });

  it('an episode id that does not exist shows "Episode not found"', async () => {
    renderApp('/episodes/6730f9f9f9f9f9f9f9f9f9f9/draw');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Episode not found' }),
    ).toBeTruthy();
  });

  it('a badly formatted episode id shows "Episode not found"', async () => {
    renderApp('/episodes/not-an-id/notes');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Episode not found' }),
    ).toBeTruthy();
  });

  it('an unknown step shows "Step not found"', async () => {
    renderApp(`/episodes/${MOONLIT_EPISODE_1}/storyboard`);
    await act(async () => {});

    expect(screen.getByRole('heading', { level: 1, name: 'Step not found' })).toBeTruthy();
  });

  it('an address without a step opens the Notes step', async () => {
    renderApp(`/episodes/${MOONLIT_EPISODE_1}`);

    expect(await screen.findByRole('heading', { level: 1, name: 'Episode 1' })).toBeTruthy();
    expect(location()).toBe(`/episodes/${MOONLIT_EPISODE_1}/notes`);
  });
});
