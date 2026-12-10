import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import { ApiRequestError } from '../../api/client.js';
import { getNote, saveNote } from '../../api/notes.js';
import { ToastProvider } from '../../components/ui/Toast.jsx';
import NotesStep, {
  MAX_NOTE_LENGTH,
  NOTES_PLACEHOLDER,
  SAVE_FAILED_MESSAGE,
  TOO_LONG_MESSAGE,
  savedLabel,
} from './NotesStep.jsx';

// Tests for the Notes step (Task 5.4): loading the note, the guide placeholder, the counter,
// "Unsaved changes", Save with its saving and saved states, the error toast after a failed
// save (keeping the text), the 20,000 character limit, and the load error and missing episode
// states. The notes API module is replaced by test functions, so no request leaves the test.
vi.mock('../../api/notes.js', () => ({
  getNote: vi.fn(),
  saveNote: vi.fn(),
}));

const EPISODE = {
  id: '6730f4a8b9c0d1e2f3a4b5c6',
  series: '6730f2c4d5e6f7a8b9c0d1e2',
  creator: '6730f1a2b3c4d5e6f7a8b9c0',
  number: 2,
  title: '',
  status: 'draft',
  publishedAt: null,
  lastSavedAt: null,
  createdAt: '2026-11-10T09:15:00.000Z',
  updatedAt: '2026-11-10T09:15:00.000Z',
};

// GET answers: a note never saved (I8), and a saved one.
const UNSAVED_NOTE = {
  id: null,
  episode: EPISODE.id,
  creator: EPISODE.creator,
  content: '',
  createdAt: null,
  updatedAt: null,
};
const SAVED_NOTE = {
  id: '6730f9a8b9c0d1e2f3a4b5c6',
  episode: EPISODE.id,
  creator: EPISODE.creator,
  content: 'Mina finds a key in the flour sack.',
  createdAt: '2026-11-10T09:20:00.000Z',
  updatedAt: '2026-11-10T09:25:00.000Z',
};

// What PUT answers for the given content, saved now.
function savedNote(content) {
  const time = new Date().toISOString();
  return { ...SAVED_NOTE, content, updatedAt: time };
}

// A promise the test resolves or rejects itself, to hold the step in a waiting state.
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

// A switch that closes the step, as moving to another step does.
function Harness() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setOpen(false)}>
        Close the step
      </button>
      {open && <NotesStep episode={EPISODE} />}
    </>
  );
}

function renderStep() {
  return render(
    <ToastProvider>
      <MemoryRouter>
        <Harness />
      </MemoryRouter>
    </ToastProvider>,
  );
}

// Renders the step and lets the note load.
async function renderLoaded() {
  renderStep();
  return await screen.findByLabelText('Episode notes');
}

function saveButton() {
  return screen.getByRole('button', { name: /^(Save|Saving\.\.\.)$/ });
}

function statusText() {
  return screen.getByRole('status').textContent;
}

function type(box, value) {
  fireEvent.change(box, { target: { value } });
}

beforeEach(() => {
  vi.resetAllMocks();
  getNote.mockResolvedValue(UNSAVED_NOTE);
});

describe('NotesStep loading', () => {
  it('shows a spinner while the note loads', async () => {
    const pending = deferred();
    getNote.mockReturnValue(pending.promise);
    renderStep();

    expect(screen.getByText('Loading the notes')).toBeTruthy();
    expect(screen.queryByLabelText('Episode notes')).toBeNull();
    expect(getNote).toHaveBeenCalledWith(EPISODE.id);

    await act(async () => pending.resolve(UNSAVED_NOTE));
    expect(screen.getByLabelText('Episode notes')).toBeTruthy();
  });

  it('shows an empty box with the guide placeholder for a note never saved', async () => {
    const box = await renderLoaded();

    expect(box.tagName).toBe('TEXTAREA');
    expect(box.value).toBe('');
    expect(box.getAttribute('placeholder')).toBe(NOTES_PLACEHOLDER);
    expect(NOTES_PLACEHOLDER).toBe('Premise:\nCharacters in this episode:\nScene list:');
    expect(box.hasAttribute('maxlength')).toBe(false);
    expect(statusText()).toBe('');
    expect(saveButton().disabled).toBe(true);
    expect(screen.getByText('0 / 20,000 characters')).toBeTruthy();
  });

  it('shows the saved note with when it was last saved', async () => {
    getNote.mockResolvedValue(SAVED_NOTE);
    const box = await renderLoaded();

    expect(box.value).toBe(SAVED_NOTE.content);
    expect(statusText()).toBe(savedLabel(SAVED_NOTE.updatedAt));
    expect(saveButton().disabled).toBe(true);
    expect(screen.getByText('35 / 20,000 characters')).toBeTruthy();
  });

  it('the counter is the box hint, read with it by screen readers', async () => {
    const box = await renderLoaded();
    const hintId = box.getAttribute('aria-describedby');
    expect(document.getElementById(hintId).textContent).toBe('0 / 20,000 characters');
  });

  it('shows an error with "Try again" when loading fails, and loads again', async () => {
    getNote.mockRejectedValueOnce(apiError(500, 'INTERNAL_ERROR', 'Something went wrong.'));
    renderStep();

    expect(await screen.findByText("Couldn't load the notes.")).toBeTruthy();
    expect(screen.queryByLabelText('Episode notes')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByLabelText('Episode notes')).toBeTruthy();
    expect(getNote).toHaveBeenCalledTimes(2);
  });

  it('shows that the episode is gone, with a dashboard link, when the note answers 404', async () => {
    getNote.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Episode not found.'));
    renderStep();

    expect(
      await screen.findByText("This episode doesn't exist, or it has been deleted."),
    ).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Back to Dashboard' });
    expect(link.getAttribute('href')).toBe('/dashboard');
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });
});

describe('NotesStep editing', () => {
  it('shows "Unsaved changes" after typing, and enables Save', async () => {
    const box = await renderLoaded();

    type(box, 'Premise: a midnight delivery.');
    expect(statusText()).toBe('Unsaved changes');
    expect(saveButton().disabled).toBe(false);
    expect(screen.getByText('29 / 20,000 characters')).toBeTruthy();
  });

  it('typing back the saved text clears "Unsaved changes" again', async () => {
    getNote.mockResolvedValue(SAVED_NOTE);
    const box = await renderLoaded();

    type(box, 'Something else');
    expect(statusText()).toBe('Unsaved changes');
    type(box, SAVED_NOTE.content);
    expect(statusText()).toBe(savedLabel(SAVED_NOTE.updatedAt));
    expect(saveButton().disabled).toBe(true);
  });

  it('does not save by itself while typing (auto-save is Task 8.13)', async () => {
    const box = await renderLoaded();
    type(box, 'Draft');
    await act(async () => {});
    expect(saveNote).not.toHaveBeenCalled();
  });
});

describe('NotesStep saving', () => {
  it('Save shows the saving state, then "Saved at ..."', async () => {
    const pending = deferred();
    saveNote.mockReturnValue(pending.promise);
    const box = await renderLoaded();

    type(box, 'Scene list:\n1. The bakery at midnight');
    saveButton().focus();
    fireEvent.click(saveButton());

    expect(saveNote).toHaveBeenCalledWith(EPISODE.id, 'Scene list:\n1. The bakery at midnight');
    expect(saveButton().textContent).toBe('Saving...');
    expect(saveButton().disabled).toBe(true);
    expect(statusText()).toBe('Saving...');
    // Save cannot keep the focus while disabled, so it moves to the box, which stays editable.
    expect(document.activeElement).toBe(box);
    expect(box.disabled).toBe(false);

    const answer = savedNote('Scene list:\n1. The bakery at midnight');
    await act(async () => pending.resolve(answer));

    expect(statusText()).toBe(savedLabel(answer.updatedAt));
    expect(statusText()).toMatch(/^Saved at \d\d:\d\d$/);
    expect(saveButton().textContent).toBe('Save');
    expect(saveButton().disabled).toBe(true);
    expect(box.value).toBe('Scene list:\n1. The bakery at midnight');
  });

  it('a change typed during the save stays as "Unsaved changes" afterwards', async () => {
    const pending = deferred();
    saveNote.mockReturnValue(pending.promise);
    const box = await renderLoaded();

    type(box, 'First');
    fireEvent.click(saveButton());
    type(box, 'First and more');
    expect(statusText()).toBe('Saving...');

    await act(async () => pending.resolve(savedNote('First')));
    expect(box.value).toBe('First and more');
    expect(statusText()).toBe('Unsaved changes');
    expect(saveButton().disabled).toBe(false);
  });

  it('can save an emptied note', async () => {
    getNote.mockResolvedValue(SAVED_NOTE);
    saveNote.mockResolvedValue(savedNote(''));
    const box = await renderLoaded();

    type(box, '');
    fireEvent.click(saveButton());
    await act(async () => {});
    expect(saveNote).toHaveBeenCalledWith(EPISODE.id, '');
    expect(statusText()).toMatch(/^Saved at /);
  });

  it('a failed save shows the error toast and keeps the text, and Save works again', async () => {
    saveNote.mockRejectedValueOnce(
      apiError(0, 'NETWORK_ERROR', 'Could not reach the server. Check your connection.'),
    );
    const box = await renderLoaded();

    type(box, 'Precious notes');
    fireEvent.click(saveButton());

    expect(await screen.findByText(SAVE_FAILED_MESSAGE)).toBeTruthy();
    expect(SAVE_FAILED_MESSAGE).toBe("Couldn't save your notes. Try again.");
    expect(box.value).toBe('Precious notes');
    expect(statusText()).toBe('Unsaved changes');
    expect(saveButton().textContent).toBe('Save');
    expect(saveButton().disabled).toBe(false);

    saveNote.mockResolvedValueOnce(savedNote('Precious notes'));
    fireEvent.click(saveButton());
    await waitFor(() => expect(statusText()).toMatch(/^Saved at /));
    expect(saveNote).toHaveBeenCalledTimes(2);
  });

  it('a failed save after a saved one keeps the old saved text as the saved version', async () => {
    getNote.mockResolvedValue(SAVED_NOTE);
    saveNote.mockRejectedValue(apiError(500, 'INTERNAL_ERROR', 'Something went wrong.'));
    const box = await renderLoaded();

    type(box, 'New version');
    fireEvent.click(saveButton());
    expect(await screen.findByText(SAVE_FAILED_MESSAGE)).toBeTruthy();

    type(box, SAVED_NOTE.content);
    expect(statusText()).toBe(savedLabel(SAVED_NOTE.updatedAt));
  });

  it('a content error from the server shows under the box, with the toast', async () => {
    saveNote.mockRejectedValue(
      apiError(400, 'VALIDATION_ERROR', 'Some fields are not valid.', [
        { field: 'content', message: 'Content must be at most 20000 characters.' },
      ]),
    );
    const box = await renderLoaded();

    type(box, 'Fine here');
    fireEvent.click(saveButton());

    expect(await screen.findByText(SAVE_FAILED_MESSAGE)).toBeTruthy();
    expect(screen.getByText(TOO_LONG_MESSAGE)).toBeTruthy();
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(box.value).toBe('Fine here');

    // Editing clears the server's message.
    type(box, 'Fine here!');
    expect(screen.queryByText(TOO_LONG_MESSAGE)).toBeNull();
  });

  it('a save answered with 404 says the episode was deleted, and keeps the text', async () => {
    saveNote.mockRejectedValue(apiError(404, 'NOT_FOUND', 'Episode not found.'));
    const box = await renderLoaded();

    type(box, 'Notes to keep');
    fireEvent.click(saveButton());

    expect(
      await screen.findByText("Couldn't save your notes: this episode has been deleted."),
    ).toBeTruthy();
    expect(
      screen.getByText(/This episode has been deleted, so these notes can't be saved/),
    ).toBeTruthy();
    expect(box.value).toBe('Notes to keep');
    expect(statusText()).toBe('Unsaved changes');
  });

  it('a save that fails after the step has closed still shows the error toast', async () => {
    const pending = deferred();
    saveNote.mockReturnValue(pending.promise);
    const box = await renderLoaded();

    type(box, 'Unfinished');
    fireEvent.click(saveButton());
    fireEvent.click(screen.getByRole('button', { name: 'Close the step' }));
    expect(screen.queryByLabelText('Episode notes')).toBeNull();

    await act(async () => pending.reject(apiError(500, 'INTERNAL_ERROR', 'Something went wrong.')));
    expect(screen.getByText(SAVE_FAILED_MESSAGE)).toBeTruthy();
  });
});

describe('NotesStep length limit', () => {
  it('accepts exactly 20,000 characters', async () => {
    saveNote.mockResolvedValue(savedNote('a'.repeat(MAX_NOTE_LENGTH)));
    const box = await renderLoaded();

    type(box, 'a'.repeat(MAX_NOTE_LENGTH));
    expect(screen.getByText('20,000 / 20,000 characters')).toBeTruthy();
    expect(screen.queryByText(TOO_LONG_MESSAGE)).toBeNull();
    expect(saveButton().disabled).toBe(false);
    fireEvent.click(saveButton());
    await act(async () => {});
    expect(saveNote).toHaveBeenCalledTimes(1);
  });

  it('over 20,000 characters keeps the text, shows the error and blocks Save', async () => {
    const box = await renderLoaded();
    const tooLong = 'a'.repeat(MAX_NOTE_LENGTH + 1);

    type(box, tooLong);
    expect(box.value).toBe(tooLong);
    expect(screen.getByText('20,001 / 20,000 characters')).toBeTruthy();
    expect(screen.getByText(TOO_LONG_MESSAGE)).toBeTruthy();
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(saveButton().disabled).toBe(true);

    fireEvent.submit(box.closest('form'));
    await act(async () => {});
    expect(saveNote).not.toHaveBeenCalled();

    type(box, tooLong.slice(1));
    expect(screen.queryByText(TOO_LONG_MESSAGE)).toBeNull();
    expect(saveButton().disabled).toBe(false);
  });
});

describe('savedLabel', () => {
  const now = new Date(2026, 11, 10, 15, 0);

  it('says "Saved at HH:MM" for a save today', () => {
    expect(savedLabel(new Date(2026, 11, 10, 14, 3).toISOString(), now)).toBe('Saved at 14:03');
  });

  it('adds the day for an earlier save this year', () => {
    expect(savedLabel(new Date(2026, 10, 10, 9, 25).toISOString(), now)).toBe(
      'Last saved 10 Nov, 09:25',
    );
  });

  it('adds the year for a save in another year', () => {
    expect(savedLabel(new Date(2025, 0, 2, 8, 5).toISOString(), now)).toBe(
      'Last saved 2 Jan 2025, 08:05',
    );
  });
});
