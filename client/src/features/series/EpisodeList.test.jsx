import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useParams } from 'react-router';
import { ApiRequestError } from '../../api/client.js';
import { getSeries } from '../../api/series.js';
import {
  createEpisode,
  deleteEpisode,
  listEpisodes,
  reorderEpisodes,
  updateEpisode,
} from '../../api/episodes.js';
import { ToastProvider } from '../../components/ui/Toast.jsx';
import SeriesPage from './SeriesPage.jsx';

// Tests for the episode actions on the series page (Task 4.14): + New episode, inline rename,
// Up and Down, and Delete with the ConfirmDialog, including errors, one action at a time,
// focus and the phone layout; and the Open link to the workspace (Task 4.17). The API modules are replaced by test functions, so no request
// leaves the test. The in-memory mock order is tested in EpisodeList.mockMode.test.jsx.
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
const ID_1 = '6730f6c0d1e2f3a4b5c6d7e8';
const ID_3 = '6730f7d1e2f3a4b5c6d7e8f9';
const ID_4 = '6730f8e2f3a4b5c6d7e8f9a0';
const NEW_ID = '6730f9f3a4b5c6d7e8f9a0b1';

const SERIES = {
  id: SERIES_ID,
  creator: '6730f1a2b3c4d5e6f7a8b9c0',
  title: 'Paper Kites',
  description: 'Two friends and a rooftop.',
  createdAt: '2026-11-08T14:00:00.000Z',
  updatedAt: '2026-11-09T16:30:00.000Z',
};

function episode(id, number, title, status = 'draft') {
  return { id, series: SERIES_ID, number, title, status, lastSavedAt: null };
}

// Numbered 1, 3 and 4: the gap a delete leaves.
const EPISODES = [
  episode(ID_1, 1, 'The First Night', 'published'),
  episode(ID_3, 3, 'Flour and Moonlight', 'unpublished'),
  episode(ID_4, 4, ''),
];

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

const NETWORK_ERROR = () =>
  apiError(0, 'NETWORK_ERROR', 'Could not reach the server. Check your connection and try again.');

async function renderLoadedPage() {
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[`/series/${SERIES_ID}`]}>
        <Routes>
          <Route path="/series/:seriesId" element={<SeriesPage />} />
          <Route path="/episodes/:episodeId/:step" element={<WorkspaceTarget />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
  await act(async () => {});
}

// Shows where an Open link led, so a click can be checked without the real workspace.
function WorkspaceTarget() {
  const { episodeId, step } = useParams();
  return (
    <p>
      Arrived at {step} of {episodeId}
    </p>
  );
}

// [number, title] of each row, as shown on the screen (screen-reader-only text left out).
function shownRows() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => {
      const [number, title] = within(row).getAllByRole('cell');
      const titleButton = title.querySelector('button[data-control="title"]');
      const shownTitle = titleButton
        ? [...titleButton.childNodes]
            .filter((node) => !node.classList?.contains('sr-only'))
            .map((node) => node.textContent)
            .join('')
        : null;
      return [number.textContent, shownTitle];
    });
}

function newEpisodeButton() {
  return screen.getByRole('button', { name: /^(\+ New episode|Adding\.\.\.)$/ });
}

function titleButton(number) {
  return screen.getByRole('button', { name: new RegExp(`rename episode ${number}$`) });
}

function upButton(number) {
  return screen.getByRole('button', { name: `Move episode ${number} up` });
}

function downButton(number) {
  return screen.getByRole('button', { name: `Move episode ${number} down` });
}

function deleteButton(number) {
  return screen.getByRole('button', { name: `Delete episode ${number}` });
}

function openLink(number) {
  return screen.getByRole('link', { name: `Open episode ${number}` });
}

function renameField(number) {
  return screen.getByLabelText(`Title of episode ${number}`);
}

// Save, Saving... or Cancel of the rename form (the series form has its own Save button).
function renameButton(number, name) {
  return within(renameField(number).form).getByRole('button', { name });
}

// Every episode action button, plus + New episode.
function actionButtons() {
  return [newEpisodeButton(), ...document.querySelectorAll('button[data-control]:not([disabled])')];
}

beforeEach(() => {
  vi.resetAllMocks();
  getSeries.mockResolvedValue(SERIES);
  listEpisodes.mockResolvedValue(EPISODES);
});

describe('New episode', () => {
  it('adds the episode only after the server has created it, then focuses its title', async () => {
    const request = deferred();
    createEpisode.mockReturnValue(request.promise);
    await renderLoadedPage();

    newEpisodeButton().focus();
    fireEvent.click(newEpisodeButton());

    expect(createEpisode).toHaveBeenCalledWith(SERIES_ID);
    expect(newEpisodeButton().textContent).toBe('Adding...');
    // Every action is unavailable while it runs, but the pressed button keeps focus.
    for (const button of actionButtons()) {
      expect(button.getAttribute('aria-disabled')).toBe('true');
    }
    expect(document.activeElement).toBe(newEpisodeButton());
    expect(screen.getByRole('table').getAttribute('aria-busy')).toBe('true');
    expect(shownRows()).toHaveLength(3);

    await act(async () => request.resolve(episode(NEW_ID, 5, '')));

    expect(shownRows()).toEqual([
      ['1', 'The First Night'],
      ['3', 'Flour and Moonlight'],
      ['4', '(untitled)'],
      ['5', '(untitled)'],
    ]);
    expect(screen.getByText('Episode added')).toBeTruthy();
    expect(newEpisodeButton().textContent).toBe('+ New episode');
    expect(newEpisodeButton().getAttribute('aria-disabled')).toBeNull();
    expect(screen.getByRole('table').getAttribute('aria-busy')).toBeNull();
    expect(document.activeElement).toBe(titleButton(5));
  });

  it('turns the empty state into the list', async () => {
    listEpisodes.mockResolvedValue([]);
    createEpisode.mockResolvedValue(episode(NEW_ID, 1, ''));
    await renderLoadedPage();
    expect(screen.getByText('No episodes yet.')).toBeTruthy();

    await act(async () => fireEvent.click(newEpisodeButton()));

    expect(screen.queryByText('No episodes yet.')).toBeNull();
    expect(shownRows()).toEqual([['1', '(untitled)']]);
  });

  it('shows an error and keeps the list when creating fails', async () => {
    createEpisode.mockRejectedValueOnce(NETWORK_ERROR());
    await renderLoadedPage();

    await act(async () => fireEvent.click(newEpisodeButton()));

    expect(screen.getByRole('alert').textContent).toBe(
      'Could not reach the server. Check your connection and try again.',
    );
    expect(shownRows()).toHaveLength(3);
    expect(newEpisodeButton().getAttribute('aria-disabled')).toBeNull();
    expect(screen.queryByText('Episode added')).toBeNull();

    // The message goes away when the next action starts.
    createEpisode.mockResolvedValueOnce(episode(NEW_ID, 5, ''));
    await act(async () => fireEvent.click(newEpisodeButton()));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(shownRows()).toHaveLength(4);
  });

  it('shows a general message for an error that is not from the API', async () => {
    createEpisode.mockRejectedValue(new TypeError('x is undefined'));
    await renderLoadedPage();

    await act(async () => fireEvent.click(newEpisodeButton()));

    expect(screen.getByRole('alert').textContent).toBe("Couldn't add an episode. Try again.");
  });

  it('shows Series not found when the series was deleted meanwhile', async () => {
    createEpisode.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Series not found.'));
    await renderLoadedPage();

    await act(async () => fireEvent.click(newEpisodeButton()));

    expect(screen.getByRole('heading', { level: 1, name: 'Series not found' })).toBeTruthy();
  });

  it('starts only one request for a double click', async () => {
    const request = deferred();
    createEpisode.mockReturnValue(request.promise);
    await renderLoadedPage();

    fireEvent.click(newEpisodeButton());
    fireEvent.click(newEpisodeButton());
    await act(async () => request.resolve(episode(NEW_ID, 5, '')));

    expect(createEpisode).toHaveBeenCalledTimes(1);
    expect(shownRows()).toHaveLength(4);
  });
});

describe('Rename', () => {
  it('opens a field with the current title, and Escape cancels without saving', async () => {
    await renderLoadedPage();

    fireEvent.click(titleButton(1));

    const field = renameField(1);
    expect(field.value).toBe('The First Night');
    expect(document.activeElement).toBe(field);
    expect(renameButton(1, 'Save')).toBeTruthy();

    fireEvent.change(field, { target: { value: 'Something else' } });
    fireEvent.keyDown(field, { key: 'Escape' });

    expect(screen.queryByLabelText('Title of episode 1')).toBeNull();
    expect(shownRows()[0]).toEqual(['1', 'The First Night']);
    expect(document.activeElement).toBe(titleButton(1));
    expect(updateEpisode).not.toHaveBeenCalled();
  });

  it('Cancel closes the field without saving', async () => {
    await renderLoadedPage();
    fireEvent.click(titleButton(3));
    fireEvent.change(renameField(3), { target: { value: 'Changed' } });

    fireEvent.click(renameButton(3, 'Cancel'));

    expect(screen.queryByLabelText('Title of episode 3')).toBeNull();
    expect(shownRows()[1]).toEqual(['3', 'Flour and Moonlight']);
    expect(document.activeElement).toBe(titleButton(3));
    expect(updateEpisode).not.toHaveBeenCalled();
  });

  it('refuses a title over 100 characters (after trimming)', async () => {
    await renderLoadedPage();
    fireEvent.click(titleButton(1));
    const field = renameField(1);

    fireEvent.change(field, { target: { value: 'a'.repeat(101) } });
    fireEvent.submit(field.form);

    expect(screen.getByText('Title must be at most 100 characters.')).toBeTruthy();
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(field.value).toBe('a'.repeat(101));
    expect(document.activeElement).toBe(field);
    expect(updateEpisode).not.toHaveBeenCalled();

    // Typing clears the message.
    fireEvent.change(field, { target: { value: 'a'.repeat(100) } });
    expect(screen.queryByText('Title must be at most 100 characters.')).toBeNull();
  });

  it('accepts exactly 100 characters once the spaces around them are trimmed', async () => {
    updateEpisode.mockResolvedValue(episode(ID_1, 1, 'b'.repeat(100), 'published'));
    await renderLoadedPage();
    fireEvent.click(titleButton(1));

    fireEvent.change(renameField(1), { target: { value: `   ${'b'.repeat(100)}   ` } });
    await act(async () => fireEvent.submit(renameField(1).form));

    expect(updateEpisode).toHaveBeenCalledWith(ID_1, { title: 'b'.repeat(100) });
  });

  it('saves with Enter: trims, shows Saving..., then the new title, a toast and focus back', async () => {
    const request = deferred();
    updateEpisode.mockReturnValue(request.promise);
    await renderLoadedPage();
    fireEvent.click(titleButton(3));
    const field = renameField(3);

    fireEvent.change(field, { target: { value: '  Rooftop Rain  ' } });
    // Enter in a one-field form submits it.
    fireEvent.submit(field.form);

    expect(updateEpisode).toHaveBeenCalledWith(ID_3, { title: 'Rooftop Rain' });
    const save = renameButton(3, 'Saving...');
    expect(save.getAttribute('aria-disabled')).toBe('true');
    expect(renameButton(3, 'Cancel').getAttribute('aria-disabled')).toBe('true');
    // readOnly, not disabled, so focus stays in the field.
    expect(field.readOnly).toBe(true);
    expect(document.activeElement).toBe(field);
    expect(newEpisodeButton().getAttribute('aria-disabled')).toBe('true');
    // Escape does nothing while saving.
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(renameField(3)).toBeTruthy();

    await act(async () => request.resolve(episode(ID_3, 3, 'Rooftop Rain', 'unpublished')));

    expect(screen.queryByLabelText('Title of episode 3')).toBeNull();
    expect(shownRows()[1]).toEqual(['3', 'Rooftop Rain']);
    expect(screen.getByText('Episode renamed')).toBeTruthy();
    expect(document.activeElement).toBe(titleButton(3));
  });

  it('saves an empty title, which shows (untitled)', async () => {
    updateEpisode.mockResolvedValue(episode(ID_1, 1, '', 'published'));
    await renderLoadedPage();
    fireEvent.click(titleButton(1));

    fireEvent.change(renameField(1), { target: { value: '   ' } });
    await act(async () => fireEvent.click(renameButton(1, 'Save')));

    expect(updateEpisode).toHaveBeenCalledWith(ID_1, { title: '' });
    expect(shownRows()[0]).toEqual(['1', '(untitled)']);
  });

  it('closes without asking the server when nothing changed', async () => {
    await renderLoadedPage();
    fireEvent.click(titleButton(1));

    fireEvent.change(renameField(1), { target: { value: ' The First Night ' } });
    fireEvent.submit(renameField(1).form);

    expect(updateEpisode).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Title of episode 1')).toBeNull();
    expect(document.activeElement).toBe(titleButton(1));
  });

  it('shows a server title error under the field and keeps what was typed', async () => {
    updateEpisode.mockRejectedValue(
      apiError(400, 'VALIDATION_ERROR', 'Some fields are not valid.', [
        { field: 'title', message: 'Title must be at most 100 characters.' },
      ]),
    );
    await renderLoadedPage();
    fireEvent.click(titleButton(1));
    fireEvent.change(renameField(1), { target: { value: 'New name' } });

    await act(async () => fireEvent.submit(renameField(1).form));

    expect(screen.getByText('Title must be at most 100 characters.')).toBeTruthy();
    expect(renameField(1).value).toBe('New name');
    expect(renameField(1).readOnly).toBe(false);
    expect(document.activeElement).toBe(renameField(1));
    expect(screen.queryByText('Episode renamed')).toBeNull();
  });

  it('shows any other error under the field and lets the user try again', async () => {
    updateEpisode.mockRejectedValueOnce(NETWORK_ERROR());
    await renderLoadedPage();
    fireEvent.click(titleButton(1));
    fireEvent.change(renameField(1), { target: { value: 'New name' } });

    await act(async () => fireEvent.submit(renameField(1).form));

    expect(
      screen.getByText('Could not reach the server. Check your connection and try again.'),
    ).toBeTruthy();
    expect(shownRows()[1]).toEqual(['3', 'Flour and Moonlight']);

    updateEpisode.mockResolvedValueOnce(episode(ID_1, 1, 'New name', 'published'));
    await act(async () => fireEvent.submit(renameField(1).form));

    expect(shownRows()[0]).toEqual(['1', 'New name']);
  });

  it('reloads the list with a message when the episode no longer exists', async () => {
    updateEpisode.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Episode not found.'));
    await renderLoadedPage();
    listEpisodes.mockResolvedValue([EPISODES[0], EPISODES[2]]);
    fireEvent.click(titleButton(3));
    fireEvent.change(renameField(3), { target: { value: 'New name' } });

    await act(async () => fireEvent.submit(renameField(3).form));

    expect(listEpisodes).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('alert').textContent).toBe(
      'That episode no longer exists. The episode list has been reloaded.',
    );
    expect(shownRows()).toEqual([
      ['1', 'The First Night'],
      ['4', '(untitled)'],
    ]);
    // The focused field disappeared, so focus goes to the Episodes heading.
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Episodes' }));
  });
});

describe('Up and Down', () => {
  it('disables Up on the first episode and Down on the last', async () => {
    await renderLoadedPage();

    expect(upButton(1).disabled).toBe(true);
    expect(downButton(1).disabled).toBe(false);
    expect(upButton(3).disabled).toBe(false);
    expect(downButton(3).disabled).toBe(false);
    expect(upButton(4).disabled).toBe(false);
    expect(downButton(4).disabled).toBe(true);
  });

  it('disables both for a single episode', async () => {
    listEpisodes.mockResolvedValue([EPISODES[0]]);
    await renderLoadedPage();

    expect(upButton(1).disabled).toBe(true);
    expect(downButton(1).disabled).toBe(true);
  });

  it('changes the order only after the server answers, using its numbers, and focus follows', async () => {
    const request = deferred();
    reorderEpisodes.mockReturnValue(request.promise);
    await renderLoadedPage();

    downButton(3).focus();
    fireEvent.click(downButton(3));

    expect(reorderEpisodes).toHaveBeenCalledWith(SERIES_ID, [ID_1, ID_4, ID_3]);
    // Nothing moves yet, every action is unavailable, and focus stays on the pressed button.
    expect(shownRows().map(([number]) => number)).toEqual(['1', '3', '4']);
    for (const button of actionButtons()) {
      expect(button.getAttribute('aria-disabled')).toBe('true');
    }
    expect(document.activeElement).toBe(downButton(3));

    // The server renumbers by position: 1, 2, 3 (the gap closes).
    await act(async () =>
      request.resolve([
        episode(ID_1, 1, 'The First Night', 'published'),
        episode(ID_4, 2, ''),
        episode(ID_3, 3, 'Flour and Moonlight', 'unpublished'),
      ]),
    );

    expect(shownRows()).toEqual([
      ['1', 'The First Night'],
      ['2', '(untitled)'],
      ['3', 'Flour and Moonlight'],
    ]);
    expect(screen.getByText('Episode moved to number 3')).toBeTruthy();
    // It reached the bottom, so its Down is disabled and focus goes to its Up button.
    expect(downButton(3).disabled).toBe(true);
    expect(document.activeElement).toBe(upButton(3));
    expect(newEpisodeButton().getAttribute('aria-disabled')).toBeNull();
  });

  it('keeps focus on Up while the episode can still go higher', async () => {
    reorderEpisodes.mockResolvedValue([
      episode(ID_1, 1, 'The First Night', 'published'),
      episode(ID_4, 2, ''),
      episode(ID_3, 3, 'Flour and Moonlight', 'unpublished'),
    ]);
    await renderLoadedPage();

    await act(async () => fireEvent.click(upButton(4)));

    expect(reorderEpisodes).toHaveBeenCalledWith(SERIES_ID, [ID_1, ID_4, ID_3]);
    expect(document.activeElement).toBe(upButton(2));
  });

  it('moves focus to Down when the episode reaches the top', async () => {
    reorderEpisodes.mockResolvedValue([
      episode(ID_3, 1, 'Flour and Moonlight', 'unpublished'),
      episode(ID_1, 2, 'The First Night', 'published'),
      episode(ID_4, 3, ''),
    ]);
    await renderLoadedPage();

    await act(async () => fireEvent.click(upButton(3)));

    expect(shownRows()[0]).toEqual(['1', 'Flour and Moonlight']);
    expect(upButton(1).disabled).toBe(true);
    expect(document.activeElement).toBe(downButton(1));
  });

  it('shows an error and keeps the order when moving fails', async () => {
    reorderEpisodes.mockRejectedValue(NETWORK_ERROR());
    await renderLoadedPage();

    await act(async () => fireEvent.click(downButton(1)));

    expect(screen.getByRole('alert').textContent).toBe(
      'Could not reach the server. Check your connection and try again.',
    );
    expect(shownRows().map(([number]) => number)).toEqual(['1', '3', '4']);
    expect(downButton(1).getAttribute('aria-disabled')).toBeNull();
  });

  it('reloads the list when it no longer matches the series', async () => {
    reorderEpisodes.mockRejectedValue(
      apiError(400, 'VALIDATION_ERROR', 'Some fields are not valid.', [
        { field: 'episodeIds', message: 'List every episode of this series exactly once.' },
      ]),
    );
    await renderLoadedPage();
    listEpisodes.mockResolvedValue([...EPISODES, episode(NEW_ID, 5, 'Added elsewhere')]);

    await act(async () => fireEvent.click(downButton(1)));

    expect(screen.getByRole('alert').textContent).toBe(
      'The episode list had changed, so it has been reloaded. Check the order and try again.',
    );
    expect(shownRows()).toHaveLength(4);
  });

  it('shows a message when that reload fails too', async () => {
    reorderEpisodes.mockRejectedValue(apiError(400, 'VALIDATION_ERROR', 'Not valid.', []));
    await renderLoadedPage();
    listEpisodes.mockRejectedValue(NETWORK_ERROR());

    await act(async () => fireEvent.click(downButton(1)));

    expect(screen.getByRole('alert').textContent).toBe(
      "Couldn't reload the episode list. Reload the page to see the latest episodes.",
    );
    expect(shownRows()).toHaveLength(3);
  });

  it('shows Series not found when the series was deleted meanwhile', async () => {
    reorderEpisodes.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Series not found.'));
    await renderLoadedPage();

    await act(async () => fireEvent.click(downButton(1)));

    expect(screen.getByRole('heading', { level: 1, name: 'Series not found' })).toBeTruthy();
  });
});

describe('Delete', () => {
  it('asks first, and Cancel keeps the episode', async () => {
    await renderLoadedPage();
    deleteButton(3).focus();

    fireEvent.click(deleteButton(3));

    const dialog = screen.getByRole('alertdialog', { name: 'Delete episode 3?' });
    expect(
      within(dialog).getByText(
        'This deletes the episode, its notes and its panels. Other episodes keep their numbers.',
      ),
    ).toBeTruthy();
    // Focus starts on Cancel, so Enter straight away never deletes.
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Cancel' }));

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(deleteEpisode).not.toHaveBeenCalled();
    expect(shownRows()).toHaveLength(3);
    expect(document.activeElement).toBe(deleteButton(3));
  });

  it('deletes after confirming: Deleting..., then the row goes, numbers keep their gaps', async () => {
    const request = deferred();
    deleteEpisode.mockReturnValue(request.promise);
    await renderLoadedPage();
    fireEvent.click(deleteButton(3));
    const dialog = screen.getByRole('alertdialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(deleteEpisode).toHaveBeenCalledWith(ID_3);
    expect(within(dialog).getByRole('button', { name: 'Deleting...' }).disabled).toBe(true);
    expect(within(dialog).getByRole('button', { name: 'Cancel' }).disabled).toBe(true);

    await act(async () => request.resolve());

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(shownRows()).toEqual([
      ['1', 'The First Night'],
      ['4', '(untitled)'],
    ]);
    expect(screen.getByText('Episode deleted')).toBeTruthy();
    // Focus goes to the Delete button of the episode that took its place.
    expect(document.activeElement).toBe(deleteButton(4));
  });

  it('moves focus to the episode before when the last row is deleted', async () => {
    deleteEpisode.mockResolvedValue();
    await renderLoadedPage();
    fireEvent.click(deleteButton(4));

    await act(async () =>
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
      ),
    );

    expect(shownRows().map(([number]) => number)).toEqual(['1', '3']);
    expect(document.activeElement).toBe(deleteButton(3));
  });

  it('shows the empty state and focuses + New episode when the last episode goes', async () => {
    listEpisodes.mockResolvedValue([EPISODES[0]]);
    deleteEpisode.mockResolvedValue();
    await renderLoadedPage();
    fireEvent.click(deleteButton(1));

    await act(async () =>
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
      ),
    );

    expect(screen.getByText('No episodes yet.')).toBeTruthy();
    expect(document.activeElement).toBe(newEpisodeButton());
  });

  it('keeps the dialog open with the error when deleting fails', async () => {
    deleteEpisode.mockRejectedValueOnce(NETWORK_ERROR());
    await renderLoadedPage();
    fireEvent.click(deleteButton(3));
    const dialog = screen.getByRole('alertdialog');

    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' })));

    expect(within(dialog).getByRole('alert').textContent).toBe(
      'Could not reach the server. Check your connection and try again.',
    );
    expect(within(dialog).getByRole('button', { name: 'Delete' }).disabled).toBe(false);
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(shownRows()).toHaveLength(3);
    expect(screen.queryByText('Episode deleted')).toBeNull();

    // Trying again works.
    deleteEpisode.mockResolvedValueOnce();
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' })));
    expect(shownRows()).toHaveLength(2);
  });

  it('shows a general message for an error that is not from the API', async () => {
    deleteEpisode.mockRejectedValue(new TypeError('x is undefined'));
    await renderLoadedPage();
    fireEvent.click(deleteButton(3));

    await act(async () =>
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
      ),
    );

    expect(within(screen.getByRole('alertdialog')).getByRole('alert').textContent).toBe(
      "Couldn't delete the episode. Try again.",
    );
  });

  it('closes the dialog and reloads the list when the episode no longer exists', async () => {
    deleteEpisode.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Episode not found.'));
    await renderLoadedPage();
    listEpisodes.mockResolvedValue([EPISODES[0], EPISODES[2]]);
    fireEvent.click(deleteButton(3));

    await act(async () =>
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
      ),
    );

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByRole('alert').textContent).toBe(
      'That episode no longer exists. The episode list has been reloaded.',
    );
    expect(shownRows().map(([number]) => number)).toEqual(['1', '4']);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Episodes' }));
  });

  it('shows Series not found when the reload finds the series gone', async () => {
    deleteEpisode.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Episode not found.'));
    await renderLoadedPage();
    listEpisodes.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Series not found.'));
    fireEvent.click(deleteButton(3));

    await act(async () =>
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
      ),
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Series not found' })).toBeTruthy();
  });
});

describe('Open', () => {
  it('links every episode to its Notes step in the workspace', async () => {
    await renderLoadedPage();

    expect(openLink(1).getAttribute('href')).toBe(`/episodes/${ID_1}/notes`);
    expect(openLink(3).getAttribute('href')).toBe(`/episodes/${ID_3}/notes`);
    // An untitled episode has an Open link too.
    expect(openLink(4).getAttribute('href')).toBe(`/episodes/${ID_4}/notes`);
    expect(openLink(1).textContent).toBe('Open');
  });

  it('comes first in the row, before Up, Down and Delete', async () => {
    await renderLoadedPage();

    const actionsCell = within(screen.getAllByRole('row')[1]).getAllByRole('cell')[4];
    const names = [...actionsCell.querySelectorAll('a, button')].map((element) =>
      element.getAttribute('aria-label'),
    );
    expect(names).toEqual([
      'Open episode 1',
      'Move episode 1 up',
      'Move episode 1 down',
      'Delete episode 1',
    ]);
  });

  it('opens the Notes step of the episode clicked', async () => {
    await renderLoadedPage();

    fireEvent.click(openLink(3));

    expect(screen.getByText(`Arrived at notes of ${ID_3}`)).toBeTruthy();
  });

  it('follows the new order after a move', async () => {
    reorderEpisodes.mockResolvedValue([
      episode(ID_3, 1, 'Flour and Moonlight', 'unpublished'),
      episode(ID_1, 2, 'The First Night', 'published'),
      episode(ID_4, 3, ''),
    ]);
    await renderLoadedPage();

    await act(async () => fireEvent.click(downButton(1)));

    expect(openLink(1).getAttribute('href')).toBe(`/episodes/${ID_3}/notes`);
    expect(openLink(2).getAttribute('href')).toBe(`/episodes/${ID_1}/notes`);
  });

  it('does not leave the page while another action is running', async () => {
    const request = deferred();
    reorderEpisodes.mockReturnValue(request.promise);
    await renderLoadedPage();

    fireEvent.click(downButton(1));
    expect(openLink(3).getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(openLink(3));
    expect(screen.queryByText(/Arrived at/)).toBeNull();

    await act(async () => request.resolve(EPISODES));

    expect(openLink(3).getAttribute('aria-disabled')).toBeNull();
    fireEvent.click(openLink(3));
    expect(screen.getByText(`Arrived at notes of ${ID_3}`)).toBeTruthy();
  });
});

describe('One action at a time', () => {
  it('ignores other actions while one is running', async () => {
    const request = deferred();
    reorderEpisodes.mockReturnValue(request.promise);
    await renderLoadedPage();

    fireEvent.click(downButton(1));
    fireEvent.click(newEpisodeButton());
    fireEvent.click(upButton(4));
    fireEvent.click(deleteButton(3));
    fireEvent.click(titleButton(3));

    expect(createEpisode).not.toHaveBeenCalled();
    expect(reorderEpisodes).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByLabelText('Title of episode 3')).toBeNull();

    await act(async () =>
      request.resolve([
        episode(ID_3, 1, 'Flour and Moonlight', 'unpublished'),
        episode(ID_1, 2, 'The First Night', 'published'),
        episode(ID_4, 3, ''),
      ]),
    );

    // Afterwards the actions work again.
    fireEvent.click(deleteButton(3));
    expect(screen.getByRole('alertdialog', { name: 'Delete episode 3?' })).toBeTruthy();
  });

  it('does not save a rename while another action is running', async () => {
    const request = deferred();
    reorderEpisodes.mockReturnValue(request.promise);
    await renderLoadedPage();
    fireEvent.click(titleButton(4));
    fireEvent.change(renameField(4), { target: { value: 'Later' } });

    fireEvent.click(downButton(1));
    expect(renameButton(4, 'Save').getAttribute('aria-disabled')).toBe('true');
    fireEvent.submit(renameField(4).form);

    expect(updateEpisode).not.toHaveBeenCalled();
    await act(async () => request.resolve(EPISODES));
  });
});

describe('Phone layout', () => {
  // jsdom does not apply CSS, so these check the Tailwind classes that make the layout.
  it('turns each row into a card with the actions on their own wrapping line', async () => {
    await renderLoadedPage();

    const [header, firstRow] = screen.getAllByRole('rowgroup');
    expect(header.className).toContain('sr-only');
    expect(header.className).toContain('sm:not-sr-only');

    const row = within(firstRow).getAllByRole('row')[0];
    expect(row.className).toContain('flex-wrap');
    expect(row.className).toContain('sm:table-row');

    const actionsCell = within(row).getAllByRole('cell')[4];
    expect(actionsCell.className).toContain('basis-full');
    expect(actionsCell.className).toContain('sm:table-cell');
    expect(actionsCell.firstElementChild.className).toContain('flex-wrap');
    expect(within(actionsCell).getAllByRole('button')).toHaveLength(3);
    expect(within(actionsCell).getAllByRole('link')).toHaveLength(1);
  });

  it('gives the rename field the whole card line', async () => {
    await renderLoadedPage();
    fireEvent.click(titleButton(1));

    expect(renameField(1).closest('[role="cell"]').className).toContain('basis-full');
  });
});
