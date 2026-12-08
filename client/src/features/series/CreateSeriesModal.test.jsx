import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ApiRequestError } from '../../api/client.js';
import { createSeries } from '../../api/series.js';
import { ToastProvider } from '../../components/ui/Toast.jsx';
import CreateSeriesModal from './CreateSeriesModal.jsx';

// Component tests for the Create Series modal's validation (Task 4.17), with the modal on its
// own instead of inside the dashboard. The rules are those of POST /api/series (docs/api.md):
// title 1-100 characters and description 0-1000 characters, both counted after trimming.
// Opening, closing, saving and the dashboard's list are tested in DashboardPage.test.jsx.
// The series API module is replaced by test functions, so no request leaves the test.
vi.mock('../../api/series.js', () => ({
  listMySeries: vi.fn(),
  createSeries: vi.fn(),
  getSeries: vi.fn(),
  updateSeries: vi.fn(),
  deleteSeries: vi.fn(),
}));

const TITLE_ERROR = 'Title must be 1-100 characters.';
const DESCRIPTION_ERROR = 'Description must be at most 1000 characters.';

const CREATED_SERIES = {
  id: '6730f2c4d5e6f7a8b9c0d1f0',
  creator: '6730f1a2b3c4d5e6f7a8b9c0',
  title: 'Rooftop Notes',
  description: '',
  createdAt: '2026-12-08T10:00:00.000Z',
  updatedAt: '2026-12-08T10:00:00.000Z',
};

let onClose;
let onCreated;

// ToastProvider wraps the modal as in main.jsx, so the "Series created" toast can be shown.
function renderModal(open = true) {
  return render(
    <ToastProvider>
      <CreateSeriesModal open={open} onClose={onClose} onCreated={onCreated} />
    </ToastProvider>,
  );
}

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

function typeInto(field, value) {
  fireEvent.change(field, { target: { value } });
}

// The error message linked to a field (aria-describedby), or null when it has none.
function linkedError(field) {
  const ids = (field.getAttribute('aria-describedby') ?? '').split(' ');
  const error = ids.find((id) => id.endsWith('-error'));
  return error ? document.getElementById(error).textContent : null;
}

// Fills in the form and presses "Create series", letting a request (if any) finish.
async function submit({ title = '', description = '' } = {}) {
  typeInto(titleField(), title);
  typeInto(descriptionField(), description);
  await act(async () => fireEvent.click(createButton()));
}

function apiValidationError(details) {
  return new ApiRequestError({
    status: 400,
    code: 'VALIDATION_ERROR',
    message: 'Some fields are not valid.',
    details,
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  onClose = vi.fn();
  onCreated = vi.fn();
});

describe('CreateSeriesModal', () => {
  it('shows nothing while closed', () => {
    renderModal(false);

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('CreateSeriesModal validation in the browser', () => {
  it.each([
    ['an empty title', ''],
    ['a title of only spaces', '    '],
    ['a title of 101 characters', 'a'.repeat(101)],
    ['a title of 101 characters inside spaces', `  ${'a'.repeat(101)}  `],
  ])('refuses %s without sending anything', async (_, title) => {
    renderModal();

    await submit({ title });

    expect(linkedError(titleField())).toBe(TITLE_ERROR);
    expect(titleField().getAttribute('aria-invalid')).toBe('true');
    expect(descriptionField().getAttribute('aria-invalid')).toBeNull();
    expect(createSeries).not.toHaveBeenCalled();
    expect(onCreated).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    // What was typed is kept so it can be fixed.
    expect(titleField().value).toBe(title);
  });

  it.each([
    ['a title of 1 character', 'R', 'R'],
    ['a title of 100 characters once trimmed', `   ${'a'.repeat(100)}   `, 'a'.repeat(100)],
  ])('accepts %s and sends it trimmed', async (_, typed, sent) => {
    createSeries.mockResolvedValue(CREATED_SERIES);
    renderModal();

    await submit({ title: typed });

    expect(createSeries).toHaveBeenCalledWith({ title: sent, description: '' });
    expect(onCreated).toHaveBeenCalledWith(CREATED_SERIES);
    expect(screen.getByText('Series created')).toBeTruthy();
  });

  it('accepts a description of exactly 1000 characters', async () => {
    createSeries.mockResolvedValue(CREATED_SERIES);
    renderModal();

    await submit({ title: 'Rooftop Notes', description: 'b'.repeat(1000) });

    expect(within(dialog()).queryByText(DESCRIPTION_ERROR)).toBeNull();
    expect(createSeries).toHaveBeenCalledWith({
      title: 'Rooftop Notes',
      description: 'b'.repeat(1000),
    });
  });

  it('refuses a description of 1001 characters', async () => {
    renderModal();

    await submit({ title: 'Rooftop Notes', description: 'b'.repeat(1001) });

    expect(linkedError(descriptionField())).toBe(DESCRIPTION_ERROR);
    expect(descriptionField().getAttribute('aria-invalid')).toBe('true');
    expect(titleField().getAttribute('aria-invalid')).toBeNull();
    expect(createSeries).not.toHaveBeenCalled();
  });

  it('counts the description after trimming and sends it trimmed', async () => {
    createSeries.mockResolvedValue(CREATED_SERIES);
    renderModal();

    // 1006 characters as typed, but 1000 once the spaces around them are removed.
    await submit({ title: 'Rooftop Notes', description: `   ${'b'.repeat(1000)}   ` });

    expect(within(dialog()).queryByText(DESCRIPTION_ERROR)).toBeNull();
    expect(createSeries).toHaveBeenCalledWith({
      title: 'Rooftop Notes',
      description: 'b'.repeat(1000),
    });
  });

  it('sends a description of only spaces as empty', async () => {
    createSeries.mockResolvedValue(CREATED_SERIES);
    renderModal();

    await submit({ title: 'Rooftop Notes', description: '     ' });

    expect(createSeries).toHaveBeenCalledWith({ title: 'Rooftop Notes', description: '' });
  });

  it('shows both errors at the same time', async () => {
    renderModal();

    await submit({ title: '  ', description: 'b'.repeat(1001) });

    expect(linkedError(titleField())).toBe(TITLE_ERROR);
    expect(linkedError(descriptionField())).toBe(DESCRIPTION_ERROR);
    expect(titleField().getAttribute('aria-invalid')).toBe('true');
    expect(descriptionField().getAttribute('aria-invalid')).toBe('true');
    expect(createSeries).not.toHaveBeenCalled();
  });

  it('clears only the error of the field that is edited', async () => {
    renderModal();
    await submit({ title: '', description: 'b'.repeat(1001) });

    typeInto(titleField(), 'Rooftop Notes');

    expect(linkedError(titleField())).toBeNull();
    expect(linkedError(descriptionField())).toBe(DESCRIPTION_ERROR);

    typeInto(descriptionField(), 'b'.repeat(1000));

    expect(linkedError(descriptionField())).toBeNull();
  });

  it('sends the request once both fields are fixed', async () => {
    createSeries.mockResolvedValue(CREATED_SERIES);
    renderModal();
    await submit({ title: '', description: 'b'.repeat(1001) });

    await submit({ title: 'Rooftop Notes', description: 'Letters left on a city roof.' });

    expect(createSeries).toHaveBeenCalledTimes(1);
    expect(createSeries).toHaveBeenCalledWith({
      title: 'Rooftop Notes',
      description: 'Letters left on a city roof.',
    });
  });
});

describe('CreateSeriesModal validation errors from the server', () => {
  it('shows a description error under its field and moves focus to it', async () => {
    createSeries.mockRejectedValue(
      apiValidationError([{ field: 'description', message: 'Description is too long.' }]),
    );
    renderModal();

    await submit({ title: 'Rooftop Notes', description: 'Letters left on a city roof.' });

    // The wireframe's wording is shown, not the server's.
    expect(linkedError(descriptionField())).toBe(DESCRIPTION_ERROR);
    expect(linkedError(titleField())).toBeNull();
    expect(document.activeElement).toBe(descriptionField());
    expect(descriptionField().value).toBe('Letters left on a city roof.');
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('shows both errors and moves focus to the first field with an error', async () => {
    createSeries.mockRejectedValue(
      apiValidationError([
        { field: 'description', message: 'Description is too long.' },
        { field: 'title', message: 'Title is required.' },
      ]),
    );
    renderModal();

    await submit({ title: 'Rooftop Notes', description: 'Letters left on a city roof.' });

    expect(linkedError(titleField())).toBe(TITLE_ERROR);
    expect(linkedError(descriptionField())).toBe(DESCRIPTION_ERROR);
    expect(document.activeElement).toBe(titleField());
  });

  it('shows a problem with any other field at the top of the form', async () => {
    createSeries.mockRejectedValue(
      apiValidationError([{ field: 'creator', message: 'Creator is not valid.' }]),
    );
    renderModal();

    await submit({ title: 'Rooftop Notes' });

    expect(within(dialog()).getByRole('alert').textContent).toBe('Some fields are not valid.');
    expect(titleField().getAttribute('aria-invalid')).toBeNull();
    expect(descriptionField().getAttribute('aria-invalid')).toBeNull();
    // With no field to point at, focus goes back to the title.
    expect(document.activeElement).toBe(titleField());
  });
});
