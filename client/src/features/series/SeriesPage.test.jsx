import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { ApiRequestError } from '../../api/client.js';
import { getSeries, updateSeries } from '../../api/series.js';
import { listEpisodes } from '../../api/episodes.js';
import { ToastProvider } from '../../components/ui/Toast.jsx';
import SeriesPage from './SeriesPage.jsx';
import { formatLastSaved } from './EpisodeList.jsx';

// Tests for the series page (Task 4.13): loading, the page with its episodes, no episodes,
// not found (missing, someone else's, badly formatted id), the load error with "Try again",
// and saving the title and description. The API modules are replaced by test functions, so
// no request leaves the test. The episode actions (Task 4.14) are tested in
// EpisodeList.test.jsx.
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

  it('shows Delete series disabled (Task 4.15), + New episode enabled, and no Open link', async () => {
    await renderLoadedPage();

    expect(screen.getByRole('button', { name: 'Delete series' }).disabled).toBe(true);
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
