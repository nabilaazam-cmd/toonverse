import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { ApiRequestError } from '../../api/client.js';
import { deleteSeries, getSeries, updateSeries } from '../../api/series.js';
import { createEpisode, deleteEpisode, listEpisodes } from '../../api/episodes.js';
import { ToastProvider } from '../../components/ui/Toast.jsx';
import SeriesPage, { deleteSeriesMessage } from './SeriesPage.jsx';
import { formatLastSaved } from './EpisodeList.jsx';

// Tests for the series page (Task 4.13): loading, the page with its episodes, no episodes,
// not found (missing, someone else's, badly formatted id), the load error with "Try again",
// saving the title and description, and deleting the series (Task 4.15). The API modules are
// replaced by test functions, so no request leaves the test. The episode actions (Task 4.14)
// are tested in EpisodeList.test.jsx.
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

const SERIES_ID = '6730f2c4d5e6f7a8b9c0d1e3';
const MINUTE = 60 * 1000;

function minutesAgo(minutes) {
  return new Date(Date.now() - minutes * MINUTE).toISOString();
}

// Shaped like GET /api/series/:seriesId returns it (the second demo series in seriesMocks.js).
const SERIES = {
  id: SERIES_ID,
  creator: '6730f1a2b3c4d5e6f7a8b9c0',
  title: 'Paper Kites',
  description: 'Two friends and a rooftop.',
  createdAt: '2026-11-08T14:00:00.000Z',
  updatedAt: '2026-11-09T16:30:00.000Z',
};

// One episode of each status, numbered 1, 3 and 4 (the gap a delete leaves).
const EPISODES = [
  {
    id: '6730f6c0d1e2f3a4b5c6d7e8',
    series: SERIES_ID,
    number: 1,
    title: 'The First Night',
    status: 'published',
    lastSavedAt: minutesAgo(5),
  },
  {
    id: '6730f7d1e2f3a4b5c6d7e8f9',
    series: SERIES_ID,
    number: 3,
    title: 'Flour and Moonlight',
    status: 'unpublished',
    lastSavedAt: minutesAgo(120),
  },
  {
    id: '6730f8e2f3a4b5c6d7e8f9a0',
    series: SERIES_ID,
    number: 4,
    title: '',
    status: 'draft',
    lastSavedAt: null,
  },
];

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

function apiError(status, code, message, details = null) {
  return new ApiRequestError({ status, code, message, details });
}

function renderPage(id = SERIES_ID) {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[`/series/${id}`]}>
        <Routes>
          <Route path="/series/:seriesId" element={<SeriesPage />} />
          <Route path="/dashboard" element={<p>Arrived at dashboard</p>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

// Renders the page and lets both requests finish.
async function renderLoadedPage(id) {
  renderPage(id);
  await act(async () => {});
}

function titleField() {
  return screen.getByLabelText('Series title');
}

function descriptionField() {
  return screen.getByLabelText('Description');
}

function saveButton() {
  return screen.getByRole('button', { name: /^(Save|Saving\.\.\.)$/ });
}

function typeInto(field, value) {
  fireEvent.change(field, { target: { value } });
}

function rowTexts() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    );
}

beforeEach(() => {
  vi.resetAllMocks();
  getSeries.mockResolvedValue(SERIES);
  listEpisodes.mockResolvedValue(EPISODES);
});

describe('SeriesPage loading', () => {
  it('loads the series and its episodes by the id in the address', async () => {
    const request = deferred();
    getSeries.mockReturnValue(request.promise);
    renderPage();

    expect(screen.getByRole('status').textContent).toContain('Loading the series');
    // Screen readers get a plain "Series" heading until the title is known; it is not shown.
    const loadingHeadings = screen.getAllByRole('heading', { level: 1 });
    expect(loadingHeadings.map((h) => h.textContent)).toEqual(['Series']);
    expect(loadingHeadings[0].className).toBe('sr-only');
    expect(getSeries).toHaveBeenCalledWith(SERIES_ID);
    expect(listEpisodes).toHaveBeenCalledWith(SERIES_ID);

    await act(async () => request.resolve(SERIES));

    expect(screen.queryByRole('status')).toBeNull();
    // Once loaded, the series title is the only page heading.
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
      'Paper Kites',
    ]);
  });

  it('closing during loading causes no errors', async () => {
    const request = deferred();
    getSeries.mockReturnValue(request.promise);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount } = renderPage();

    unmount();
    await act(async () => request.resolve(SERIES));

    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});

describe('SeriesPage with a series', () => {
  it('shows the back link, the saved title and the filled-in fields', async () => {
    await renderLoadedPage();

    const back = screen.getByRole('link', { name: 'Back to Dashboard' });
    expect(back.getAttribute('href')).toBe('/dashboard');
    expect(screen.getByRole('heading', { level: 1, name: 'Paper Kites' })).toBeTruthy();
    expect(titleField().value).toBe('Paper Kites');
    expect(descriptionField().value).toBe('Two friends and a rooftop.');
    expect(descriptionField().tagName).toBe('TEXTAREA');

    fireEvent.click(back);
    expect(screen.getByText('Arrived at dashboard')).toBeTruthy();
  });

  it('lists the episodes with number, title, status and last saved', async () => {
    await renderLoadedPage();

    const headings = screen.getAllByRole('columnheader').map((th) => th.textContent);
    expect(headings).toEqual(['#', 'Title', 'Status', 'Last saved', 'Actions']);
    // The title cell also holds screen-reader text ("rename episode N"), and the last cell the
    // episode actions (Task 4.14); both are left out here.
    expect(rowTexts().map((cells) => cells.slice(0, 4))).toEqual([
      ['1', 'The First Night, rename episode 1', 'published', '5 minutes ago'],
      ['3', 'Flour and Moonlight, rename episode 3', 'unpublished', '2 hours ago'],
      ['4', '(untitled), rename episode 4', 'draft', 'Not saved yet'],
    ]);
    expect(screen.getByText('5 minutes ago').getAttribute('dateTime')).toBe(
      EPISODES[0].lastSavedAt,
    );
  });

  it('shows Delete series and + New episode enabled, and no Open link', async () => {
    await renderLoadedPage();

    const deleteButton = screen.getByRole('button', { name: 'Delete series' });
    expect(deleteButton.disabled).toBe(false);
    expect(deleteButton.getAttribute('aria-disabled')).toBeNull();
    const newEpisode = screen.getByRole('button', { name: '+ New episode' });
    expect(newEpisode.disabled).toBe(false);
    expect(newEpisode.getAttribute('aria-disabled')).toBeNull();
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeTruthy();
    // Open and Publish/Unpublish come with later tasks.
    expect(screen.queryByRole('link', { name: 'Open' })).toBeNull();
    expect(screen.queryByRole('button', { name: /publish/i })).toBeNull();
  });

  it('shows No episodes yet. when the series has no episodes', async () => {
    listEpisodes.mockResolvedValue([]);
    await renderLoadedPage();

    expect(screen.getByText('No episodes yet.')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Episodes' })).toBeTruthy();
  });
});

describe('formatLastSaved', () => {
  // Built from local date parts, so the expected text does not depend on the time zone.
  const now = new Date(2026, 11, 6, 12, 0);

  it('uses relative wording within a day', () => {
    expect(formatLastSaved(new Date(2026, 11, 6, 11, 59, 30).toISOString(), now)).toBe('just now');
    expect(formatLastSaved(new Date(2026, 11, 6, 11, 59).toISOString(), now)).toBe('1 minute ago');
    expect(formatLastSaved(new Date(2026, 11, 6, 11, 15).toISOString(), now)).toBe(
      '45 minutes ago',
    );
    expect(formatLastSaved(new Date(2026, 11, 6, 11, 0).toISOString(), now)).toBe('1 hour ago');
    expect(formatLastSaved(new Date(2026, 11, 5, 13, 0).toISOString(), now)).toBe('23 hours ago');
    // A time slightly in the future (a clock difference) counts as just now.
    expect(formatLastSaved(new Date(2026, 11, 6, 12, 5).toISOString(), now)).toBe('just now');
  });

  it('shows the date and time after a day, with the year only when it is not this year', () => {
    expect(formatLastSaved(new Date(2026, 10, 13, 9, 55).toISOString(), now)).toBe('13 Nov, 09:55');
    expect(formatLastSaved(new Date(2025, 10, 13, 18, 20).toISOString(), now)).toBe(
      '13 Nov 2025, 18:20',
    );
  });
});

describe('SeriesPage not found', () => {
  it('shows Series not found for a missing series', async () => {
    getSeries.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Series not found.'));
    await renderLoadedPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Series not found' })).toBeTruthy();
    expect(screen.getByText("This series doesn't exist, or it has been deleted.")).toBeTruthy();
    expect(screen.queryByLabelText('Series title')).toBeNull();

    fireEvent.click(screen.getByRole('link', { name: 'Back to Dashboard' }));
    expect(screen.getByText('Arrived at dashboard')).toBeTruthy();
  });

  it("shows the same page for someone else's series (the episode list is refused too)", async () => {
    getSeries.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Series not found.'));
    listEpisodes.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Series not found.'));
    await renderLoadedPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Series not found' })).toBeTruthy();
  });

  it('shows the same page for a badly formatted id', async () => {
    const badId = apiError(400, 'VALIDATION_ERROR', 'Some fields are not valid.', [
      { field: 'seriesId', message: 'Not a valid id.' },
    ]);
    getSeries.mockRejectedValue(badId);
    listEpisodes.mockRejectedValue(badId);
    await renderLoadedPage('not-an-id');

    expect(getSeries).toHaveBeenCalledWith('not-an-id');
    expect(screen.getByRole('heading', { level: 1, name: 'Series not found' })).toBeTruthy();
  });
});

describe('SeriesPage load error', () => {
  it('shows the error and loads again on Try again', async () => {
    getSeries.mockRejectedValueOnce(apiError(0, 'NETWORK_ERROR', 'Network error.'));
    await renderLoadedPage();

    expect(screen.getByRole('alert').textContent).toBe("Couldn't load this series.");
    expect(screen.queryByRole('heading', { name: 'Series not found' })).toBeNull();
    // The error state also has the screen-reader-only "Series" heading, and only that one.
    const errorHeadings = screen.getAllByRole('heading', { level: 1 });
    expect(errorHeadings.map((h) => h.textContent)).toEqual(['Series']);
    expect(errorHeadings[0].className).toBe('sr-only');
    // The back link stays, so the user is never stuck.
    expect(screen.getByRole('link', { name: 'Back to Dashboard' })).toBeTruthy();

    const retry = deferred();
    getSeries.mockReturnValueOnce(retry.promise);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByRole('status').textContent).toContain('Loading the series');

    await act(async () => retry.resolve(SERIES));

    expect(getSeries).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
      'Paper Kites',
    ]);
  });
});

describe('SeriesPage saving', () => {
  it('enables Save only when something has changed, compared after trimming', async () => {
    await renderLoadedPage();
    expect(saveButton().disabled).toBe(true);

    typeInto(titleField(), 'Paper Kites 2');
    expect(saveButton().disabled).toBe(false);

    typeInto(titleField(), '  Paper Kites  ');
    expect(saveButton().disabled).toBe(true);

    typeInto(descriptionField(), 'A new description');
    expect(saveButton().disabled).toBe(false);
  });

  it('checks the title and description before saving', async () => {
    await renderLoadedPage();

    typeInto(titleField(), '   ');
    fireEvent.click(saveButton());
    expect(screen.getByText('Title must be 1-100 characters.')).toBeTruthy();
    expect(titleField().getAttribute('aria-invalid')).toBe('true');

    typeInto(titleField(), 'a'.repeat(101));
    fireEvent.click(saveButton());
    expect(screen.getByText('Title must be 1-100 characters.')).toBeTruthy();

    typeInto(titleField(), 'Paper Kites');
    typeInto(descriptionField(), 'b'.repeat(1001));
    fireEvent.click(saveButton());
    expect(screen.getByText('Description must be at most 1000 characters.')).toBeTruthy();
    expect(screen.queryByText('Title must be 1-100 characters.')).toBeNull();

    expect(updateSeries).not.toHaveBeenCalled();
  });

  it('clears a field error as soon as the field is edited', async () => {
    await renderLoadedPage();
    typeInto(titleField(), '');
    fireEvent.click(saveButton());
    expect(screen.getByText('Title must be 1-100 characters.')).toBeTruthy();

    typeInto(titleField(), 'P');

    expect(screen.queryByText('Title must be 1-100 characters.')).toBeNull();
  });

  it('locks the form while saving, then shows the saved values and a toast', async () => {
    const request = deferred();
    updateSeries.mockReturnValue(request.promise);
    await renderLoadedPage();
    typeInto(titleField(), '  Paper Kites Returns  ');
    typeInto(descriptionField(), '  Back on the roof.  ');
    fireEvent.click(saveButton());

    expect(updateSeries).toHaveBeenCalledWith(SERIES_ID, {
      title: 'Paper Kites Returns',
      description: 'Back on the roof.',
    });
    expect(saveButton().textContent).toBe('Saving...');
    expect(saveButton().disabled).toBe(true);
    expect(titleField().disabled).toBe(true);
    expect(descriptionField().disabled).toBe(true);
    // Focus stays on the form area while the fields are disabled.
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Series details' }));
    // The heading still shows the saved title while saving.
    expect(screen.getByRole('heading', { level: 1, name: 'Paper Kites' })).toBeTruthy();

    await act(async () =>
      request.resolve({
        ...SERIES,
        title: 'Paper Kites Returns',
        description: 'Back on the roof.',
      }),
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Paper Kites Returns' })).toBeTruthy();
    expect(titleField().value).toBe('Paper Kites Returns');
    expect(descriptionField().value).toBe('Back on the roof.');
    expect(screen.getByText('Series saved')).toBeTruthy();
    expect(saveButton().textContent).toBe('Save');
    expect(saveButton().disabled).toBe(true);
    expect(titleField().disabled).toBe(false);
    expect(document.activeElement).toBe(titleField());
  });

  it('shows a server field error under its field and keeps what was typed', async () => {
    updateSeries.mockRejectedValue(
      apiError(400, 'VALIDATION_ERROR', 'Some fields are not valid.', [
        { field: 'description', message: 'Description must be at most 1000 characters.' },
      ]),
    );
    await renderLoadedPage();
    typeInto(descriptionField(), 'Edited text');

    await act(async () => fireEvent.click(saveButton()));

    expect(screen.getByText('Description must be at most 1000 characters.')).toBeTruthy();
    expect(descriptionField().value).toBe('Edited text');
    expect(document.activeElement).toBe(descriptionField());
    expect(screen.queryByText('Series saved')).toBeNull();
  });

  it('shows any other error above the fields and lets the user try again', async () => {
    updateSeries.mockRejectedValueOnce(
      apiError(
        0,
        'NETWORK_ERROR',
        'Could not reach the server. Check your connection and try again.',
      ),
    );
    await renderLoadedPage();
    typeInto(titleField(), 'Paper Kites 2');

    await act(async () => fireEvent.click(saveButton()));

    expect(screen.getByRole('alert').textContent).toBe(
      'Could not reach the server. Check your connection and try again.',
    );
    expect(titleField().value).toBe('Paper Kites 2');
    expect(saveButton().disabled).toBe(false);
    expect(document.activeElement).toBe(titleField());
    expect(screen.getByRole('heading', { level: 1, name: 'Paper Kites' })).toBeTruthy();

    updateSeries.mockResolvedValueOnce({ ...SERIES, title: 'Paper Kites 2' });
    await act(async () => fireEvent.click(saveButton()));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Paper Kites 2' })).toBeTruthy();
  });

  it('shows a general message for an error that is not from the API', async () => {
    updateSeries.mockRejectedValue(new TypeError('x is undefined'));
    await renderLoadedPage();
    typeInto(titleField(), 'Paper Kites 2');

    await act(async () => fireEvent.click(saveButton()));

    expect(screen.getByRole('alert').textContent).toBe("Couldn't save the series. Try again.");
  });

  it('shows Series not found when the series was deleted while the page was open', async () => {
    updateSeries.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Series not found.'));
    await renderLoadedPage();
    typeInto(titleField(), 'Paper Kites 2');

    await act(async () => fireEvent.click(saveButton()));

    expect(screen.getByRole('heading', { level: 1, name: 'Series not found' })).toBeTruthy();
  });
});

describe('deleteSeriesMessage', () => {
  it('says how many episodes are deleted, with the right wording for 0, 1 and more', () => {
    expect(deleteSeriesMessage(0)).toBe('This series has no episodes. This cannot be undone.');
    expect(deleteSeriesMessage(1)).toBe('This also deletes its 1 episode. This cannot be undone.');
    expect(deleteSeriesMessage(3)).toBe('This also deletes its 3 episodes. This cannot be undone.');
    expect(deleteSeriesMessage(12)).toBe(
      'This also deletes its 12 episodes. This cannot be undone.',
    );
  });
});

// The delete series flow (Task 4.15, decisions D1-D8 of the Task 092 review).
describe('SeriesPage delete series', () => {
  // The page's "Delete series" button (the dialog's confirm button has the same name).
  function deleteSeriesButton() {
    const [button] = screen
      .getAllByRole('button', { name: /^Delete series$/ })
      .filter((element) => !element.closest('[role="alertdialog"]'));
    return button;
  }

  function dialog() {
    return screen.getByRole('alertdialog');
  }

  function confirmButton() {
    return within(dialog()).getByRole('button', { name: /^(Delete series|Deleting\.\.\.)$/ });
  }

  function cancelButton() {
    return within(dialog()).getByRole('button', { name: 'Cancel' });
  }

  // A real click also focuses the button; fireEvent.click alone does not, so focus it first
  // (the dialog gives focus back to the button that opened it).
  function openDialog() {
    deleteSeriesButton().focus();
    fireEvent.click(deleteSeriesButton());
    return dialog();
  }

  // A small app with a page before the series page and a "Go back" button on the dashboard,
  // to see what the browser history holds after a delete. "Go elsewhere" (outside the pages)
  // leaves the series page at any moment, like the browser's own navigation would.
  function GoBack() {
    const navigate = useNavigate();
    return (
      <>
        <p>Arrived at dashboard</p>
        <button type="button" onClick={() => navigate(-1)}>
          Go back
        </button>
      </>
    );
  }

  function GoElsewhere() {
    const navigate = useNavigate();
    return (
      <button type="button" onClick={() => navigate('/elsewhere')}>
        Go elsewhere
      </button>
    );
  }

  async function renderWithHistory() {
    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/start', `/series/${SERIES_ID}`]} initialIndex={1}>
          <GoElsewhere />
          <Routes>
            <Route path="/start" element={<p>Start page</p>} />
            <Route path="/series/:seriesId" element={<SeriesPage />} />
            <Route path="/dashboard" element={<GoBack />} />
            <Route path="/elsewhere" element={<p>Somewhere else</p>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>,
    );
    await act(async () => {});
  }

  it('opens the dialog with the series title, the episode count and Cancel focused', async () => {
    await renderLoadedPage();

    openDialog();

    expect(screen.getByRole('alertdialog', { name: 'Delete "Paper Kites"?' })).toBeTruthy();
    expect(dialog().getAttribute('aria-describedby')).toBeTruthy();
    expect(
      within(dialog()).getByText('This also deletes its 3 episodes. This cannot be undone.'),
    ).toBeTruthy();
    expect(confirmButton().textContent).toBe('Delete series');
    // Focus starts on Cancel, the safe choice: Enter straight away never deletes.
    expect(document.activeElement).toBe(cancelButton());
    expect(deleteSeries).not.toHaveBeenCalled();
  });

  it('says the series has no episodes, or has 1 episode', async () => {
    listEpisodes.mockResolvedValue([]);
    const { unmount } = renderPage();
    await act(async () => {});
    openDialog();
    expect(
      within(dialog()).getByText('This series has no episodes. This cannot be undone.'),
    ).toBeTruthy();
    unmount();

    listEpisodes.mockResolvedValue([EPISODES[0]]);
    await renderLoadedPage();
    openDialog();
    expect(
      within(dialog()).getByText('This also deletes its 1 episode. This cannot be undone.'),
    ).toBeTruthy();
  });

  it('counts the episodes shown now, after adding and deleting episodes', async () => {
    listEpisodes.mockResolvedValue([EPISODES[0]]);
    createEpisode.mockResolvedValue({
      id: '6730f9f3a4b5c6d7e8f9a0b1',
      series: SERIES_ID,
      number: 2,
      title: '',
      status: 'draft',
      lastSavedAt: null,
    });
    deleteEpisode.mockResolvedValue(undefined);
    await renderLoadedPage();

    await act(async () => fireEvent.click(screen.getByRole('button', { name: '+ New episode' })));
    openDialog();
    expect(within(dialog()).getByText(/its 2 episodes\./)).toBeTruthy();
    fireEvent.click(cancelButton());

    fireEvent.click(screen.getByRole('button', { name: 'Delete episode 1' }));
    const episodeDialog = screen.getByRole('alertdialog', { name: 'Delete episode 1?' });
    await act(async () =>
      fireEvent.click(within(episodeDialog).getByRole('button', { name: 'Delete' })),
    );
    openDialog();
    expect(within(dialog()).getByText(/its 1 episode\./)).toBeTruthy();
    fireEvent.click(cancelButton());

    fireEvent.click(screen.getByRole('button', { name: 'Delete episode 2' }));
    await act(async () =>
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
      ),
    );
    openDialog();
    expect(within(dialog()).getByText(/has no episodes\./)).toBeTruthy();
  });

  it('Cancel closes the dialog without deleting and puts focus back on Delete series', async () => {
    await renderLoadedPage();
    openDialog();

    fireEvent.click(cancelButton());

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(deleteSeries).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(deleteSeriesButton());
  });

  it('Escape closes the dialog without deleting and puts focus back on Delete series', async () => {
    await renderLoadedPage();
    openDialog();

    fireEvent.keyDown(dialog(), { key: 'Escape' });

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(deleteSeries).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(deleteSeriesButton());
  });

  it('locks the dialog while deleting and sends one request, even on a double click', async () => {
    const request = deferred();
    deleteSeries.mockReturnValue(request.promise);
    await renderLoadedPage();
    openDialog();

    fireEvent.click(confirmButton());
    fireEvent.click(confirmButton());

    expect(deleteSeries).toHaveBeenCalledTimes(1);
    expect(deleteSeries).toHaveBeenCalledWith(SERIES_ID);
    expect(confirmButton().textContent).toBe('Deleting...');
    expect(confirmButton().disabled).toBe(true);
    expect(cancelButton().disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Close' }).disabled).toBe(true);
    // Focus stays inside the dialog, on the window itself, and Escape does nothing.
    expect(document.activeElement).toBe(dialog());
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    // The rest of the page waits too.
    expect(
      screen.getByRole('button', { name: '+ New episode' }).getAttribute('aria-disabled'),
    ).toBe('true');

    await act(async () => request.resolve(undefined));
    expect(screen.getByText('Arrived at dashboard')).toBeTruthy();
  });

  it('on success goes to the dashboard with a toast, replacing the series page in history', async () => {
    deleteSeries.mockResolvedValue(undefined);
    await renderWithHistory();
    openDialog();

    await act(async () => fireEvent.click(confirmButton()));

    expect(screen.getByText('Arrived at dashboard')).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByText('Series deleted')).toBeTruthy();

    // Back skips the deleted series and returns to the page before it.
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    expect(screen.getByText('Start page')).toBeTruthy();
    expect(getSeries).toHaveBeenCalledTimes(1);
  });

  it('treats a 404 as already deleted: dashboard with an information toast', async () => {
    deleteSeries.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Series not found.'));
    await renderWithHistory();
    openDialog();

    await act(async () => fireEvent.click(confirmButton()));

    expect(screen.getByText('Arrived at dashboard')).toBeTruthy();
    const toast = screen.getByText('This series was already deleted.');
    // An information toast, not an error alert.
    expect(toast.closest('[role="alert"]')).toBeNull();
    expect(screen.queryByText('Series deleted')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    expect(screen.getByText('Start page')).toBeTruthy();
  });

  it('keeps the dialog open with any other error, then deletes on a retry', async () => {
    deleteSeries.mockRejectedValueOnce(
      apiError(500, 'INTERNAL_ERROR', 'Something went wrong on our side. Try again later.'),
    );
    await renderLoadedPage();
    openDialog();

    await act(async () => fireEvent.click(confirmButton()));

    expect(within(dialog()).getByRole('alert').textContent).toBe(
      'Something went wrong on our side. Try again later.',
    );
    expect(confirmButton().disabled).toBe(false);
    expect(document.activeElement).toBe(cancelButton());
    expect(screen.queryByText('Arrived at dashboard')).toBeNull();
    // The page behind is unchanged and usable again.
    expect(screen.getByRole('heading', { level: 1, name: 'Paper Kites' })).toBeTruthy();
    expect(deleteSeriesButton().getAttribute('aria-disabled')).toBeNull();

    deleteSeries.mockResolvedValueOnce(undefined);
    await act(async () => fireEvent.click(confirmButton()));

    expect(deleteSeries).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Arrived at dashboard')).toBeTruthy();
    expect(screen.getByText('Series deleted')).toBeTruthy();
  });

  it('shows a general message for an error that is not from the API', async () => {
    deleteSeries.mockRejectedValue(new TypeError('x is undefined'));
    await renderLoadedPage();
    openDialog();

    await act(async () => fireEvent.click(confirmButton()));

    expect(within(dialog()).getByRole('alert').textContent).toBe(
      "Couldn't delete the series. Try again.",
    );
  });

  it('clears an old error when the dialog is opened again', async () => {
    deleteSeries.mockRejectedValue(apiError(0, 'NETWORK_ERROR', 'Network error.'));
    await renderLoadedPage();
    openDialog();
    await act(async () => fireEvent.click(confirmButton()));
    expect(within(dialog()).getByRole('alert')).toBeTruthy();

    fireEvent.click(cancelButton());
    openDialog();

    expect(within(dialog()).queryByRole('alert')).toBeNull();
  });

  it('does not open while the series is saving, and Save waits while the dialog deletes', async () => {
    const save = deferred();
    updateSeries.mockReturnValue(save.promise);
    await renderLoadedPage();
    typeInto(titleField(), 'Paper Kites 2');
    fireEvent.click(saveButton());

    expect(deleteSeriesButton().getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(deleteSeriesButton());
    expect(screen.queryByRole('alertdialog')).toBeNull();

    await act(async () => save.resolve({ ...SERIES, title: 'Paper Kites 2' }));
    expect(deleteSeriesButton().getAttribute('aria-disabled')).toBeNull();

    // While a delete runs, a save cannot start (Enter in a field does nothing).
    const removal = deferred();
    deleteSeries.mockReturnValue(removal.promise);
    typeInto(titleField(), 'Paper Kites 3');
    openDialog();
    fireEvent.click(confirmButton());
    fireEvent.submit(titleField().form);
    expect(updateSeries).toHaveBeenCalledTimes(1);
    await act(async () => removal.resolve(undefined));
  });

  it('does not open while an episode action runs, and Save waits for it too', async () => {
    const creating = deferred();
    createEpisode.mockReturnValue(creating.promise);
    await renderLoadedPage();
    typeInto(titleField(), 'Paper Kites 2');
    fireEvent.click(screen.getByRole('button', { name: '+ New episode' }));

    expect(deleteSeriesButton().getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(deleteSeriesButton());
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(saveButton().disabled).toBe(true);
    fireEvent.submit(titleField().form);
    expect(updateSeries).not.toHaveBeenCalled();

    await act(async () =>
      creating.resolve({
        id: '6730f9f3a4b5c6d7e8f9a0b1',
        series: SERIES_ID,
        number: 5,
        title: '',
        status: 'draft',
        lastSavedAt: null,
      }),
    );

    expect(deleteSeriesButton().getAttribute('aria-disabled')).toBeNull();
    expect(saveButton().disabled).toBe(false);
    openDialog();
    expect(within(dialog()).getByText(/its 4 episodes\./)).toBeTruthy();
  });

  it('episode actions wait while the series is saving', async () => {
    const save = deferred();
    updateSeries.mockReturnValue(save.promise);
    await renderLoadedPage();
    typeInto(titleField(), 'Paper Kites 2');
    fireEvent.click(saveButton());

    const newEpisode = screen.getByRole('button', { name: '+ New episode' });
    expect(newEpisode.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(newEpisode);
    fireEvent.click(screen.getByRole('button', { name: 'Delete episode 1' }));
    expect(createEpisode).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).toBeNull();

    await act(async () => save.resolve({ ...SERIES, title: 'Paper Kites 2' }));
    expect(newEpisode.getAttribute('aria-disabled')).toBeNull();
  });

  it('does not move the user if the page closed while the delete was running', async () => {
    const request = deferred();
    deleteSeries.mockReturnValue(request.promise);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    await renderWithHistory();
    openDialog();
    fireEvent.click(confirmButton());

    // The user leaves (for example with the browser's own navigation) before the answer.
    fireEvent.click(screen.getByRole('button', { name: 'Go elsewhere' }));
    expect(screen.getByText('Somewhere else')).toBeTruthy();

    await act(async () => request.resolve(undefined));

    // They stay where they went; the toast still tells them the delete went through.
    expect(screen.getByText('Somewhere else')).toBeTruthy();
    expect(screen.queryByText('Arrived at dashboard')).toBeNull();
    expect(screen.getByText('Series deleted')).toBeTruthy();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it('shows a failed delete as an error toast if the page has already closed', async () => {
    const request = deferred();
    deleteSeries.mockReturnValue(request.promise);
    await renderWithHistory();
    openDialog();
    fireEvent.click(confirmButton());
    fireEvent.click(screen.getByRole('button', { name: 'Go elsewhere' }));

    await act(async () => request.reject(apiError(0, 'NETWORK_ERROR', 'Network error.')));

    expect(screen.getByText('Somewhere else')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Network error.');
  });
});
