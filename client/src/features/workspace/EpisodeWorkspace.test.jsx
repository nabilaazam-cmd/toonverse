import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import { ApiRequestError } from '../../api/client.js';
import { getSeries } from '../../api/series.js';
import { getEpisode } from '../../api/episodes.js';
import EpisodeWorkspace, {
  EpisodeWorkspaceRedirect,
  STEPS,
  episodeHeading,
} from './EpisodeWorkspace.jsx';

// Tests for the episode workspace shell (Task 4.16): the five step addresses, moving between
// steps without loading the episode again, loading, the load error with "Try again", not found
// (missing, someone else's, badly formatted id, series gone), an unknown step, the address
// without a step, the back link and the phone step menu. The API modules are replaced by test
// functions, so no request leaves the test.
vi.mock('../../api/series.js', () => ({
  listMySeries: vi.fn(),
  createSeries: vi.fn(),
  getSeries: vi.fn(),
  updateSeries: vi.fn(),
  deleteSeries: vi.fn(),
}));
vi.mock('../../api/episodes.js', () => ({
  createEpisode: vi.fn(),
  listEpisodes: vi.fn(),
  reorderEpisodes: vi.fn(),
  getEpisode: vi.fn(),
  updateEpisode: vi.fn(),
  deleteEpisode: vi.fn(),
}));
// The real Notes step (Task 5.4) has its own tests (NotesStep.test.jsx). Here a stand-in shows
// which episode the workspace handed to it.
vi.mock('../notes/NotesStep.jsx', () => ({
  default: ({ episode }) => <p>Notes step for episode {episode.number}</p>,
}));
// The real Draw step (Task 6.21) has its own tests too (DrawStep.test.jsx). This stand-in shows how many
// layers the drawing has, and its button adds one.
vi.mock('../canvas/DrawStep.jsx', () => ({
  default: ({ scene, onSceneChange }) => (
    <>
      <p>Drawing with {scene.layers.length} layer(s)</p>
      <button
        type="button"
        onClick={() => onSceneChange({ ...scene, layers: [...scene.layers, { id: 'new' }] })}
      >
        Change the drawing
      </button>
    </>
  ),
}));

const SERIES_ID = '6730f2c4d5e6f7a8b9c0d1e2';
const EPISODE_ID = '6730f7d1e2f3a4b5c6d7e8f9';
const OTHER_EPISODE_ID = '6730f8e2f3a4b5c6d7e8f9a0';

// Shaped like GET /api/series/:seriesId returns it.
const SERIES = {
  id: SERIES_ID,
  creator: '6730f1a2b3c4d5e6f7a8b9c0',
  title: 'Moonlit Bakery',
  description: 'A baker who can only open her shop at night.',
  createdAt: '2026-11-10T09:05:00.000Z',
  updatedAt: '2026-11-10T09:05:00.000Z',
};

// Shaped like GET /api/episodes/:episodeId returns it.
const EPISODE = {
  id: EPISODE_ID,
  series: SERIES_ID,
  creator: '6730f1a2b3c4d5e6f7a8b9c0',
  number: 3,
  title: 'The letter',
  status: 'draft',
  publishedAt: null,
  lastSavedAt: null,
  createdAt: '2026-11-10T09:10:00.000Z',
  updatedAt: '2026-11-10T09:10:00.000Z',
};

const PLACEHOLDERS = {
  notes: 'Notes step for episode 3',
  draw: 'Drawing with 1 layer(s)',
  panels: 'Coming soon (Task 123)',
  preview: 'Coming soon (Task 165)',
  publish: 'Coming soon (Task 176)',
};

// A promise the test resolves or rejects itself, to hold the page in a waiting state.
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function apiError(status, code, message) {
  return new ApiRequestError({ status, code, message, details: null });
}

// Shows the current address, so tests can check where a link or redirect went, and offers a
// button that opens another episode (as a later screen might link to one).
function LocationDisplay() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <p data-testid="location">{location.pathname}</p>
      <button type="button" onClick={() => navigate(`/episodes/${OTHER_EPISODE_ID}/notes`)}>
        Open the other episode
      </button>
    </>
  );
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/episodes/:episodeId" element={<EpisodeWorkspaceRedirect />} />
        <Route path="/episodes/:episodeId/:step" element={<EpisodeWorkspace />} />
        <Route path="/series/:seriesId" element={<p>Arrived at series page</p>} />
        <Route path="/dashboard" element={<p>Arrived at dashboard</p>} />
      </Routes>
      <LocationDisplay />
    </MemoryRouter>,
  );
}

// Renders the page and lets both requests finish.
async function renderLoaded(path) {
  renderAt(path);
  await act(async () => {});
}

function stepLinks() {
  const nav = screen.getByRole('navigation', { name: 'Episode steps' });
  return within(nav).getAllByRole('link');
}

function currentStepLinks() {
  return stepLinks().filter((link) => link.getAttribute('aria-current') === 'step');
}

function location() {
  return screen.getByTestId('location').textContent;
}

beforeEach(() => {
  vi.resetAllMocks();
  getEpisode.mockResolvedValue(EPISODE);
  getSeries.mockResolvedValue(SERIES);
});

describe('EpisodeWorkspace steps', () => {
  it.each(STEPS.map((step, index) => [step.slug, step.label, index]))(
    'the %s step address loads the workspace with that step current',
    async (slug, label, index) => {
      await renderLoaded(`/episodes/${EPISODE_ID}/${slug}`);

      expect(getEpisode).toHaveBeenCalledWith(EPISODE_ID);
      expect(getSeries).toHaveBeenCalledWith(SERIES_ID);
      expect(screen.getByRole('heading', { level: 1, name: 'Episode 3: The letter' })).toBeTruthy();

      const current = currentStepLinks();
      expect(current).toHaveLength(1);
      expect(current[0].textContent).toBe(`${index + 1}. ${label}`);

      const section = screen.getByRole('region', { name: label });
      expect(within(section).getByText(PLACEHOLDERS[slug])).toBeTruthy();
    },
  );

  it('shows the five steps in order, each linking to its own address', async () => {
    await renderLoaded(`/episodes/${EPISODE_ID}/notes`);

    const links = stepLinks();
    expect(links.map((link) => link.textContent)).toEqual([
      '1. Notes',
      '2. Draw',
      '3. Panels',
      '4. Preview',
      '5. Publish',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      `/episodes/${EPISODE_ID}/notes`,
      `/episodes/${EPISODE_ID}/draw`,
      `/episodes/${EPISODE_ID}/panels`,
      `/episodes/${EPISODE_ID}/preview`,
      `/episodes/${EPISODE_ID}/publish`,
    ]);
  });

  it('moving to another step changes the step area without loading the episode again', async () => {
    await renderLoaded(`/episodes/${EPISODE_ID}/notes`);

    fireEvent.click(screen.getByRole('link', { name: '4. Preview' }));
    await act(async () => {});

    expect(location()).toBe(`/episodes/${EPISODE_ID}/preview`);
    expect(screen.getByRole('region', { name: 'Preview' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Notes' })).toBeNull();
    expect(currentStepLinks()[0].textContent).toBe('4. Preview');
    expect(getEpisode).toHaveBeenCalledTimes(1);
    expect(getSeries).toHaveBeenCalledTimes(1);
  });

  it('keeps the drawing while the user visits another step', async () => {
    await renderLoaded(`/episodes/${EPISODE_ID}/draw`);
    fireEvent.click(screen.getByRole('button', { name: 'Change the drawing' }));
    expect(screen.getByText('Drawing with 2 layer(s)')).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: '1. Notes' }));
    await act(async () => {});
    expect(screen.queryByText(/^Drawing with/)).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: '2. Draw' }));
    await act(async () => {});

    expect(screen.getByText('Drawing with 2 layer(s)')).toBeTruthy();
  });

  it('starts another episode with an empty drawing', async () => {
    await renderLoaded(`/episodes/${EPISODE_ID}/draw`);
    fireEvent.click(screen.getByRole('button', { name: 'Change the drawing' }));

    fireEvent.click(screen.getByRole('button', { name: 'Open the other episode' }));
    await act(async () => {});
    fireEvent.click(screen.getByRole('link', { name: '2. Draw' }));
    await act(async () => {});

    expect(screen.getByText('Drawing with 1 layer(s)')).toBeTruthy();
  });

  it('shows "Episode N" alone for an untitled episode', async () => {
    getEpisode.mockResolvedValue({ ...EPISODE, title: '' });
    await renderLoaded(`/episodes/${EPISODE_ID}/notes`);

    expect(screen.getByRole('heading', { level: 1, name: 'Episode 3' })).toBeTruthy();
    expect(episodeHeading({ number: 7, title: '' })).toBe('Episode 7');
  });

  it('the series link in the header goes back to the series page', async () => {
    await renderLoaded(`/episodes/${EPISODE_ID}/draw`);

    const back = screen.getByRole('link', { name: /Back to Moonlit Bakery/ });
    expect(back.getAttribute('href')).toBe(`/series/${SERIES_ID}`);
    // Shown as "< Moonlit Bakery · Episode 3: The letter" (wireframe 05).
    expect(back.textContent).toContain('< Moonlit Bakery');

    fireEvent.click(back);
    expect(screen.getByText('Arrived at series page')).toBeTruthy();
  });

  it('opening another episode loads it afresh', async () => {
    await renderLoaded(`/episodes/${EPISODE_ID}/notes`);
    const next = deferred();
    getEpisode.mockReturnValue(next.promise);

    // The test-only button below the routes opens the other episode's Notes step.
    fireEvent.click(screen.getByRole('button', { name: 'Open the other episode' }));
    await act(async () => {});

    // Nothing of the old episode is shown while the new one loads.
    expect(getEpisode).toHaveBeenLastCalledWith(OTHER_EPISODE_ID);
    expect(screen.getByRole('status').textContent).toContain('Loading the episode');
    expect(screen.queryByText('Episode 3: The letter')).toBeNull();

    await act(async () => next.resolve({ ...EPISODE, id: OTHER_EPISODE_ID, number: 4, title: '' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Episode 4' })).toBeTruthy();
  });
});

describe('EpisodeWorkspace loading and errors', () => {
  it('shows a spinner and a Dashboard link while loading, and no stepper yet', async () => {
    const pending = deferred();
    getEpisode.mockReturnValue(pending.promise);
    renderAt(`/episodes/${EPISODE_ID}/notes`);

    expect(screen.getByRole('status').textContent).toContain('Loading the episode');
    expect(screen.getByRole('link', { name: /Back to Dashboard/ }).getAttribute('href')).toBe(
      '/dashboard',
    );
    expect(screen.queryByRole('navigation', { name: 'Episode steps' })).toBeNull();

    await act(async () => pending.resolve(EPISODE));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('navigation', { name: 'Episode steps' })).toBeTruthy();
  });

  it('shows an error with "Try again" when loading fails, and loads again', async () => {
    getEpisode.mockRejectedValueOnce(apiError(500, 'INTERNAL_ERROR', 'Something went wrong.'));
    await renderLoaded(`/episodes/${EPISODE_ID}/notes`);

    expect(screen.getByRole('alert').textContent).toBe("Couldn't load this episode.");
    expect(screen.queryByRole('navigation', { name: 'Episode steps' })).toBeNull();

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Try again' })));

    expect(getEpisode).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Episode 3: The letter' })).toBeTruthy();
  });

  it('shows the error state when the series fails to load for another reason', async () => {
    getSeries.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await renderLoaded(`/episodes/${EPISODE_ID}/notes`);

    expect(screen.getByRole('alert').textContent).toBe("Couldn't load this episode.");
  });

  it.each([
    ['a missing or someone else’s episode (404)', apiError(404, 'NOT_FOUND', 'Episode not found.')],
    ['a badly formatted id (400)', apiError(400, 'VALIDATION_ERROR', 'Some fields are not valid.')],
  ])('shows "Episode not found" for %s', async (_case, error) => {
    getEpisode.mockRejectedValue(error);
    await renderLoaded(`/episodes/${EPISODE_ID}/notes`);

    expect(screen.getByRole('heading', { level: 1, name: 'Episode not found' })).toBeTruthy();
    expect(screen.getByText("This episode doesn't exist, or it has been deleted.")).toBeTruthy();
    expect(getSeries).not.toHaveBeenCalled();
    expect(screen.queryByRole('navigation', { name: 'Episode steps' })).toBeNull();

    fireEvent.click(screen.getByRole('link', { name: 'Back to Dashboard' }));
    expect(screen.getByText('Arrived at dashboard')).toBeTruthy();
  });

  it('shows "Episode not found" when its series has gone (404)', async () => {
    getSeries.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Series not found.'));
    await renderLoaded(`/episodes/${EPISODE_ID}/notes`);

    expect(screen.getByRole('heading', { level: 1, name: 'Episode not found' })).toBeTruthy();
    expect(screen.queryByText('Moonlit Bakery', { exact: false })).toBeNull();
  });
});

describe('EpisodeWorkspace addresses', () => {
  it.each(['foo', 'Notes', 'step-1'])(
    'an unknown step (%s) shows "Step not found" without loading the episode',
    async (step) => {
      await renderLoaded(`/episodes/${EPISODE_ID}/${step}`);

      expect(screen.getByRole('heading', { level: 1, name: 'Step not found' })).toBeTruthy();
      expect(getEpisode).not.toHaveBeenCalled();
      expect(getSeries).not.toHaveBeenCalled();

      const link = screen.getByRole('link', { name: 'Go to the Notes step' });
      expect(link.getAttribute('href')).toBe(`/episodes/${EPISODE_ID}/notes`);
      fireEvent.click(link);
      await act(async () => {});
      expect(location()).toBe(`/episodes/${EPISODE_ID}/notes`);
      expect(getEpisode).toHaveBeenCalledWith(EPISODE_ID);
    },
  );

  it('an address without a step goes to the Notes step, replacing it in the history', async () => {
    await renderLoaded(`/episodes/${EPISODE_ID}`);

    expect(location()).toBe(`/episodes/${EPISODE_ID}/notes`);
    expect(currentStepLinks()[0].textContent).toBe('1. Notes');
  });
});

describe('EpisodeWorkspace phone step menu', () => {
  function menuButton() {
    return screen.getByRole('button', { name: /^Step \d of 5: / });
  }

  it('shows "Step N of 5" with the current step, closed at first', async () => {
    await renderLoaded(`/episodes/${EPISODE_ID}/panels`);

    expect(menuButton().textContent).toContain('Step 3 of 5: Panels');
    expect(menuButton().getAttribute('aria-expanded')).toBe('false');
    const list = document.getElementById(menuButton().getAttribute('aria-controls'));
    expect(list.tagName).toBe('OL');
    expect(list.className).toContain('hidden');
  });

  it('opens and closes with the button', async () => {
    await renderLoaded(`/episodes/${EPISODE_ID}/notes`);
    const list = document.getElementById(menuButton().getAttribute('aria-controls'));

    fireEvent.click(menuButton());
    expect(menuButton().getAttribute('aria-expanded')).toBe('true');
    expect(list.className).not.toMatch(/(^|\s)hidden(\s|$)/);

    fireEvent.click(menuButton());
    expect(menuButton().getAttribute('aria-expanded')).toBe('false');
  });

  it('Escape closes the open menu and puts the focus back on the button', async () => {
    await renderLoaded(`/episodes/${EPISODE_ID}/notes`);
    fireEvent.click(menuButton());

    const drawLink = screen.getByRole('link', { name: '2. Draw' });
    drawLink.focus();
    fireEvent.keyDown(drawLink, { key: 'Escape' });

    expect(menuButton().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(menuButton());
  });

  it('choosing a step closes the menu, moves to the step and keeps the focus on the button', async () => {
    await renderLoaded(`/episodes/${EPISODE_ID}/notes`);
    fireEvent.click(menuButton());

    fireEvent.click(screen.getByRole('link', { name: '5. Publish' }));
    await act(async () => {});

    expect(location()).toBe(`/episodes/${EPISODE_ID}/publish`);
    expect(menuButton().getAttribute('aria-expanded')).toBe('false');
    expect(menuButton().textContent).toContain('Step 5 of 5: Publish');
    expect(document.activeElement).toBe(menuButton());
  });
});
