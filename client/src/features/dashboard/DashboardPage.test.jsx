import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { ApiRequestError } from '../../api/client.js';
import { createSeries, listMySeries } from '../../api/series.js';
import { ToastProvider } from '../../components/ui/Toast.jsx';
import DashboardPage from './DashboardPage.jsx';

// Tests for the Dashboard page (Task 4.11): loading, the series cards, the empty state, the
// error state with "Try again" and the three card links; and creating a series from the page
// with the Create Series modal (Task 4.12). The modal's own component tests are Task 4.17.
// The series API module is replaced by test functions, so no request leaves the test.
vi.mock('../../api/series.js', () => ({
  listMySeries: vi.fn(),
  createSeries: vi.fn(),
  getSeries: vi.fn(),
  updateSeries: vi.fn(),
  deleteSeries: vi.fn(),
}));

const HOUR = 60 * 60 * 1000;

function hoursAgo(hours) {
  return new Date(Date.now() - hours * HOUR).toISOString();
}

// The two demo series, shaped like GET /api/series/mine returns them (and like the mock data
// in seriesMocks.js), with recent dates so the "Updated ..." wording is predictable.
const MOONLIT_BAKERY = {
  id: '6730f2c4d5e6f7a8b9c0d1e2',
  creator: '6730f1a2b3c4d5e6f7a8b9c0',
  title: 'Moonlit Bakery',
  description: 'A baker who can only open her shop at night.',
  createdAt: hoursAgo(50),
  updatedAt: hoursAgo(2),
  episodeCount: 2,
  lastEditedEpisode: {
    id: '6730f3e6f7a8b9c0d1e2f3a4',
    number: 1,
    title: '',
    lastSavedAt: hoursAgo(1),
  },
};

const SECOND_SERIES = {
  id: '6730f2c4d5e6f7a8b9c0d1e3',
  creator: '6730f1a2b3c4d5e6f7a8b9c0',
  title: '[Mock] Second demo series',
  description: 'Placeholder demo content for mock mode only.',
  createdAt: hoursAgo(100),
  updatedAt: hoursAgo(30),
  episodeCount: 3,
  lastEditedEpisode: {
    id: '6730f7d1e2f3a4b5c6d7e8f9',
    number: 3,
    title: '[Mock] Episode three',
    lastSavedAt: hoursAgo(29),
  },
};

// A series with episodes, none of them saved yet.
const UNSAVED_SERIES = {
  ...SECOND_SERIES,
  id: '6730f2c4d5e6f7a8b9c0d1e4',
  title: 'Paper Kites',
  episodeCount: 1,
  lastEditedEpisode: null,
};

// A series with no episodes.
const EMPTY_SERIES = {
  ...SECOND_SERIES,
  id: '6730f2c4d5e6f7a8b9c0d1e5',
  title: 'City of Lanterns',
  episodeCount: 0,
  lastEditedEpisode: null,
};

// A promise the test resolves or rejects itself, to hold the page in its loading state.
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

// Shows where a link led, so a click can be checked without the real pages.
function LocationTarget({ name }) {
  return <p>Arrived at {name}</p>;
}

// ToastProvider wraps the page as in main.jsx, so the "Series created" toast can be shown.
function renderDashboard() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/series/:id" element={<LocationTarget name="series" />} />
          <Route path="/episodes/:id/notes" element={<LocationTarget name="notes" />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

// Renders the page and lets listMySeries() finish.
async function renderLoadedDashboard() {
  renderDashboard();
  await act(async () => {});
}

// Queries inside the page's <main> only. The toast area (a list on document.body) and the
// modal sit outside it.
function page() {
  return within(screen.getByRole('main'));
}

function cardFor(title) {
  return screen.getByRole('heading', { name: title }).closest('li');
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('DashboardPage loading', () => {
  it('shows a loading indicator until the series arrive', async () => {
    const request = deferred();
    listMySeries.mockReturnValue(request.promise);
    renderDashboard();

    expect(screen.getByRole('status').textContent).toContain('Loading your series');
    expect(page().queryByRole('list')).toBeNull();
    expect(screen.queryByText('You have no series yet.')).toBeNull();

    await act(async () => request.resolve([MOONLIT_BAKERY]));

    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Moonlit Bakery' })).toBeTruthy();
    expect(listMySeries).toHaveBeenCalledTimes(1);
  });

  it('closing during loading causes no errors', async () => {
    const request = deferred();
    listMySeries.mockReturnValue(request.promise);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount } = renderDashboard();

    unmount();
    await act(async () => request.resolve([MOONLIT_BAKERY]));

    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});

describe('DashboardPage with series', () => {
  it("shows the demo user's two series with episode count and last update", async () => {
    listMySeries.mockResolvedValue([MOONLIT_BAKERY, SECOND_SERIES]);
    await renderLoadedDashboard();

    expect(screen.getByRole('heading', { name: 'My series', level: 1 })).toBeTruthy();
    expect(page().getAllByRole('listitem')).toHaveLength(2);

    const bakery = cardFor('Moonlit Bakery');
    expect(within(bakery).getByText(/2 episodes · Updated/)).toBeTruthy();
    expect(within(bakery).getByText('2 hours ago').getAttribute('dateTime')).toBe(
      MOONLIT_BAKERY.updatedAt,
    );

    const second = cardFor('[Mock] Second demo series');
    expect(within(second).getByText(/3 episodes · Updated/)).toBeTruthy();
    expect(within(second).getByText('yesterday')).toBeTruthy();

    expect(screen.queryByText('You have no series yet.')).toBeNull();
  });

  it('keeps the order the API returns', async () => {
    // The older series first on purpose: the page must not re-sort the list.
    listMySeries.mockResolvedValue([SECOND_SERIES, MOONLIT_BAKERY]);
    await renderLoadedDashboard();

    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(titles).toEqual(['[Mock] Second demo series', 'Moonlit Bakery']);
  });

  it('links Continue to the notes of the last edited episode', async () => {
    listMySeries.mockResolvedValue([MOONLIT_BAKERY]);
    await renderLoadedDashboard();

    const link = within(cardFor('Moonlit Bakery')).getByRole('link', {
      name: 'Continue: Episode 1',
    });
    expect(link.getAttribute('href')).toBe('/episodes/6730f3e6f7a8b9c0d1e2f3a4/notes');
    // Screen readers also hear which series the link belongs to.
    expect(document.getElementById(link.getAttribute('aria-describedby')).textContent).toBe(
      'Moonlit Bakery',
    );

    fireEvent.click(link);
    expect(screen.getByText('Arrived at notes')).toBeTruthy();
  });

  it('shows Open series when there are episodes but none has been saved', async () => {
    listMySeries.mockResolvedValue([UNSAVED_SERIES]);
    await renderLoadedDashboard();

    const card = cardFor('Paper Kites');
    expect(within(card).getByText(/1 episode · Updated/)).toBeTruthy();
    expect(within(card).queryByRole('link', { name: /Continue/ })).toBeNull();
    const link = within(card).getByRole('link', { name: 'Open series' });
    expect(link.getAttribute('href')).toBe('/series/6730f2c4d5e6f7a8b9c0d1e4');

    fireEvent.click(link);
    expect(screen.getByText('Arrived at series')).toBeTruthy();
  });

  it('shows Add the first episode when the series has no episodes', async () => {
    listMySeries.mockResolvedValue([EMPTY_SERIES]);
    await renderLoadedDashboard();

    const card = cardFor('City of Lanterns');
    expect(within(card).getByText(/0 episodes · Updated/)).toBeTruthy();
    const link = within(card).getByRole('link', { name: 'Add the first episode' });
    expect(link.getAttribute('href')).toBe('/series/6730f2c4d5e6f7a8b9c0d1e5');
  });
});

describe('DashboardPage empty state', () => {
  it('shows the empty state with Create your first series', async () => {
    listMySeries.mockResolvedValue([]);
    await renderLoadedDashboard();

    expect(screen.getByText('You have no series yet.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create your first series' }).disabled).toBe(false);
    expect(page().queryByRole('list')).toBeNull();
    expect(screen.queryByRole('button', { name: '+ New series' })).toBeNull();
  });
});

describe('DashboardPage error state', () => {
  it('shows the error and loads the list again on Try again', async () => {
    listMySeries.mockRejectedValueOnce(
      new ApiRequestError({ status: 0, code: 'NETWORK_ERROR', message: 'Network error.' }),
    );
    await renderLoadedDashboard();

    expect(screen.getByRole('alert').textContent).toBe("Couldn't load your series.");
    expect(page().queryByRole('list')).toBeNull();
    expect(screen.queryByText('You have no series yet.')).toBeNull();

    const retry = deferred();
    listMySeries.mockReturnValueOnce(retry.promise);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    // While the second attempt runs, the loading indicator replaces the error.
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('Loading your series');

    await act(async () => retry.resolve([MOONLIT_BAKERY, SECOND_SERIES]));

    expect(listMySeries).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(page().getAllByRole('listitem')).toHaveLength(2);
  });
});

// ---------- creating a series (Task 4.12) ----------

// What POST /api/series returns: a plain series, without the two dashboard fields.
const CREATED_SERIES = {
  id: '6730f2c4d5e6f7a8b9c0d1f0',
  creator: '6730f1a2b3c4d5e6f7a8b9c0',
  title: 'Rooftop Notes',
  description: 'Letters left on a city roof.',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

function dialog() {
  return screen.getByRole('dialog', { name: 'New series' });
}

function titleField() {
  return within(dialog()).getByLabelText('Title');
}

function descriptionField() {
  return within(dialog()).getByLabelText('Description (optional)');
}

function createButton() {
  return within(dialog()).getByRole('button', { name: /Create series|Creating/ });
}

function cancelButton() {
  return within(dialog()).getByRole('button', { name: 'Cancel' });
}

function typeInto(field, value) {
  fireEvent.change(field, { target: { value } });
}

// The page with Ayesha's two series and the modal open from "+ New series".
async function openFromNewSeries() {
  listMySeries.mockResolvedValue([MOONLIT_BAKERY, SECOND_SERIES]);
  await renderLoadedDashboard();
  fireEvent.click(screen.getByRole('button', { name: '+ New series' }));
}

describe('DashboardPage create series: opening and closing', () => {
  it('opens the modal from + New series with empty fields and the title focused', async () => {
    await openFromNewSeries();

    expect(titleField().value).toBe('');
    expect(descriptionField().value).toBe('');
    expect(within(dialog()).getByText('1-100 characters')).toBeTruthy();
    expect(within(dialog()).getByText('0-1000 characters')).toBeTruthy();
    expect(document.activeElement).toBe(titleField());
  });

  it('opens the modal from Create your first series', async () => {
    listMySeries.mockResolvedValue([]);
    await renderLoadedDashboard();
    fireEvent.click(screen.getByRole('button', { name: 'Create your first series' }));

    expect(dialog()).toBeTruthy();
  });

  it('closes on Cancel and on Escape without creating anything', async () => {
    await openFromNewSeries();
    typeInto(titleField(), 'Draft idea');
    fireEvent.click(cancelButton());
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '+ New series' }));
    fireEvent.keyDown(dialog(), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    expect(createSeries).not.toHaveBeenCalled();
    expect(page().getAllByRole('listitem')).toHaveLength(2);
  });

  it('starts with empty fields every time it opens', async () => {
    await openFromNewSeries();
    typeInto(titleField(), 'Draft idea');
    typeInto(descriptionField(), 'Some words');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    fireEvent.click(screen.getByRole('button', { name: '+ New series' }));
    expect(titleField().value).toBe('');
    expect(descriptionField().value).toBe('');
  });
});

describe('DashboardPage create series: validation', () => {
  it('needs a title, and a title of only spaces does not count', async () => {
    await openFromNewSeries();

    fireEvent.click(createButton());
    expect(within(dialog()).getByText('Title must be 1-100 characters.')).toBeTruthy();
    expect(titleField().getAttribute('aria-invalid')).toBe('true');

    typeInto(titleField(), '   ');
    fireEvent.click(createButton());
    expect(within(dialog()).getByText('Title must be 1-100 characters.')).toBeTruthy();
    expect(createSeries).not.toHaveBeenCalled();
  });

  it('accepts 100 characters but not 101, counted after trimming', async () => {
    await openFromNewSeries();

    typeInto(titleField(), 'a'.repeat(101));
    fireEvent.click(createButton());
    expect(within(dialog()).getByText('Title must be 1-100 characters.')).toBeTruthy();
    expect(createSeries).not.toHaveBeenCalled();

    createSeries.mockReturnValue(deferred().promise);
    typeInto(titleField(), `  ${'a'.repeat(100)}  `);
    fireEvent.click(createButton());
    expect(createSeries).toHaveBeenCalledWith({ title: 'a'.repeat(100), description: '' });
  });

  it('rejects a description longer than 1000 characters', async () => {
    await openFromNewSeries();

    typeInto(titleField(), 'Rooftop Notes');
    typeInto(descriptionField(), 'b'.repeat(1001));
    fireEvent.click(createButton());

    expect(within(dialog()).getByText('Description must be at most 1000 characters.')).toBeTruthy();
    expect(descriptionField().getAttribute('aria-invalid')).toBe('true');
    expect(createSeries).not.toHaveBeenCalled();
  });

  it('clears a field error as soon as the field is edited', async () => {
    await openFromNewSeries();
    fireEvent.click(createButton());
    expect(within(dialog()).getByText('Title must be 1-100 characters.')).toBeTruthy();

    typeInto(titleField(), 'R');

    expect(within(dialog()).queryByText('Title must be 1-100 characters.')).toBeNull();
    expect(titleField().getAttribute('aria-invalid')).toBeNull();
  });
});

describe('DashboardPage create series: saving', () => {
  it('shows the loading button and locks the modal while saving', async () => {
    const request = deferred();
    createSeries.mockReturnValue(request.promise);
    await openFromNewSeries();
    typeInto(titleField(), 'Rooftop Notes');
    fireEvent.click(createButton());

    expect(createButton().textContent).toBe('Creating...');
    expect(createButton().disabled).toBe(true);
    expect(cancelButton().disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Close' }).disabled).toBe(true);
    expect(titleField().disabled).toBe(true);
    // Focus stays inside the modal, on the window itself, while the fields are disabled.
    expect(document.activeElement).toBe(dialog());

    fireEvent.keyDown(dialog(), { key: 'Escape' });
    fireEvent.click(createButton());
    expect(dialog()).toBeTruthy();
    expect(createSeries).toHaveBeenCalledTimes(1);

    await act(async () => request.resolve(CREATED_SERIES));
  });

  it('adds the new series at the top without loading the list again, with a toast', async () => {
    createSeries.mockResolvedValue(CREATED_SERIES);
    await openFromNewSeries();
    typeInto(titleField(), '  Rooftop Notes  ');
    typeInto(descriptionField(), '  Letters left on a city roof.  ');

    await act(async () => fireEvent.click(createButton()));

    expect(createSeries).toHaveBeenCalledWith({
      title: 'Rooftop Notes',
      description: 'Letters left on a city roof.',
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Series created')).toBeTruthy();

    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(titles).toEqual(['Rooftop Notes', 'Moonlit Bakery', '[Mock] Second demo series']);
    const card = cardFor('Rooftop Notes');
    expect(within(card).getByText(/0 episodes · Updated/)).toBeTruthy();
    expect(within(card).getByText('just now')).toBeTruthy();
    expect(
      within(card).getByRole('link', { name: 'Add the first episode' }).getAttribute('href'),
    ).toBe('/series/6730f2c4d5e6f7a8b9c0d1f0');

    // Shown straight away from the create answer: the list was not loaded a second time.
    expect(listMySeries).toHaveBeenCalledTimes(1);
    // Focus goes back to the button that opened the modal.
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '+ New series' }));
  });

  it('replaces the empty state with the first series and focuses + New series', async () => {
    createSeries.mockResolvedValue(CREATED_SERIES);
    listMySeries.mockResolvedValue([]);
    await renderLoadedDashboard();
    fireEvent.click(screen.getByRole('button', { name: 'Create your first series' }));
    typeInto(titleField(), 'Rooftop Notes');

    await act(async () => fireEvent.click(createButton()));

    expect(screen.queryByText('You have no series yet.')).toBeNull();
    expect(page().getAllByRole('listitem')).toHaveLength(1);
    expect(cardFor('Rooftop Notes')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '+ New series' }));
  });
});

describe('DashboardPage create series: errors', () => {
  it('shows a server validation error under its field and keeps what was typed', async () => {
    createSeries.mockRejectedValue(
      new ApiRequestError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Some fields are not valid.',
        details: [{ field: 'title', message: 'Title must be 1 to 100 characters.' }],
      }),
    );
    await openFromNewSeries();
    typeInto(titleField(), 'Rooftop Notes');
    typeInto(descriptionField(), 'Letters left on a city roof.');

    await act(async () => fireEvent.click(createButton()));

    expect(dialog()).toBeTruthy();
    expect(within(dialog()).getByText('Title must be 1-100 characters.')).toBeTruthy();
    expect(titleField().value).toBe('Rooftop Notes');
    expect(descriptionField().value).toBe('Letters left on a city roof.');
    expect(document.activeElement).toBe(titleField());
    expect(page().getAllByRole('listitem')).toHaveLength(2);
  });

  it('shows any other error in the modal and lets the user try again', async () => {
    createSeries.mockRejectedValueOnce(
      new ApiRequestError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Could not reach the server. Check your connection and try again.',
      }),
    );
    await openFromNewSeries();
    typeInto(titleField(), 'Rooftop Notes');

    await act(async () => fireEvent.click(createButton()));

    expect(within(dialog()).getByRole('alert').textContent).toBe(
      'Could not reach the server. Check your connection and try again.',
    );
    expect(titleField().value).toBe('Rooftop Notes');
    expect(createButton().disabled).toBe(false);
    expect(cancelButton().disabled).toBe(false);
    expect(document.activeElement).toBe(titleField());
    expect(screen.queryByText('Series created')).toBeNull();

    createSeries.mockResolvedValueOnce(CREATED_SERIES);
    await act(async () => fireEvent.click(createButton()));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cardFor('Rooftop Notes')).toBeTruthy();
  });

  it('shows a general message for an error that is not from the API', async () => {
    createSeries.mockRejectedValue(new TypeError('x is undefined'));
    await openFromNewSeries();
    typeInto(titleField(), 'Rooftop Notes');

    await act(async () => fireEvent.click(createButton()));

    expect(within(dialog()).getByRole('alert').textContent).toBe(
      "Couldn't create the series. Try again.",
    );
  });
});
