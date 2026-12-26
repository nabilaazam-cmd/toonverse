import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import LayersPanel from './LayersPanel.jsx';

// Task 6.13: the layers panel shows the layers it is given and reports what the user asks for. The
// scene changes, undo and redo are tested in CanvasEditor.test.jsx.
// Task 6.14: it shows the layer count and stops adding at the layer limit.

function makeLayer(id, name, changes = {}) {
  return { id, name, visible: true, locked: false, opacity: 1, shapes: [], ...changes };
}

// Bottom to top, as in the scene.
const LAYERS = [makeLayer('a', 'Paper'), makeLayer('b', 'Sketch'), makeLayer('c', 'Ink')];
const STROKE = { type: 'stroke', id: 's1' };

function renderPanel(props = {}) {
  const handlers = {
    onSelect: vi.fn(),
    onAdd: vi.fn(),
    onRename: vi.fn(),
    onMove: vi.fn(),
    onVisibilityChange: vi.fn(),
    onLockChange: vi.fn(),
    onDelete: vi.fn(),
  };
  const all = { layers: LAYERS, activeLayerId: 'b', maxLayers: 10, ...handlers, ...props };
  const view = render(<LayersPanel {...all} />);
  return { ...handlers, update: (next) => view.rerender(<LayersPanel {...all} {...next} />) };
}

const button = (name) => screen.getByRole('button', { name });
const click = (name) => fireEvent.click(button(name));
const isUnavailable = (name) => button(name).getAttribute('aria-disabled') === 'true';
const nameField = () => screen.queryByRole('textbox', { name: 'Layer name' });
const type = (value) => fireEvent.change(nameField(), { target: { value } });

describe('LayersPanel list', () => {
  it('lists the layers top to bottom and marks only the active one', () => {
    renderPanel();

    expect(screen.getByRole('region', { name: 'Layers' })).toBeTruthy();
    const rows = within(screen.getByRole('list')).getAllByRole('listitem');
    const selectButtons = rows.map((row) => within(row).getAllByRole('button')[0]);
    expect(
      selectButtons.map((item) => [item.textContent, item.getAttribute('aria-pressed')]),
    ).toEqual([
      ['Ink', 'false'],
      ['Sketch', 'true'],
      ['Paper', 'false'],
    ]);
  });

  it('reports selecting, adding, showing or hiding, and locking or unlocking', () => {
    const handlers = renderPanel({
      layers: [makeLayer('a', 'Paper', { visible: false, locked: true }), LAYERS[1]],
    });

    click('Paper');
    click('+ Add layer');
    click('Hide Sketch');
    click('Show Paper');
    click('Lock Sketch');
    click('Unlock Paper');

    expect(handlers.onSelect.mock.calls).toEqual([['a']]);
    expect(handlers.onAdd).toHaveBeenCalledTimes(1);
    expect(handlers.onVisibilityChange.mock.calls).toEqual([
      ['b', false],
      ['a', true],
    ]);
    expect(handlers.onLockChange.mock.calls).toEqual([
      ['b', true],
      ['a', false],
    ]);
  });

  it('says why nothing can be drawn on a hidden or locked active layer', () => {
    const { update } = renderPanel();
    // The other status text is the layer limit.
    const note = () => screen.getAllByRole('status')[1].textContent;
    const withSketch = (changes) => ({ layers: [LAYERS[0], makeLayer('b', 'Sketch', changes)] });
    expect(note()).toBe('');

    update(withSketch({ visible: false }));
    expect(note()).toBe('Sketch is hidden. Show it to draw on it.');
    update(withSketch({ locked: true }));
    expect(note()).toBe('Sketch is locked. Unlock it to draw on it.');
    update(withSketch({ visible: false, locked: true }));
    expect(note()).toBe('Sketch is hidden and locked. Show and unlock it to draw on it.');
    update({ ...withSketch({ locked: true }), activeLayerId: 'a' });
    expect(note()).toBe('');
  });
});

describe('LayersPanel limit', () => {
  const makeLayers = (count) =>
    Array.from({ length: count }, (_, index) => makeLayer(`id-${index + 1}`, `Layer ${index + 1}`));
  const limitNote = () => screen.getAllByRole('status')[0];

  it('shows the count, and can still add below the limit', () => {
    const { onAdd } = renderPanel({ layers: makeLayers(9), activeLayerId: 'id-9' });

    expect(screen.getByText('9 of 10 layers (Free). Premium: 20.')).toBeTruthy();
    expect(limitNote().textContent).toBe('');
    expect(isUnavailable('+ Add layer')).toBe(false);
    expect(button('+ Add layer').hasAttribute('aria-describedby')).toBe(false);
    click('+ Add layer');
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it.each([10, 12])('cannot add with %i layers, says why, and lists every layer', (count) => {
    const { onAdd } = renderPanel({ layers: makeLayers(count), activeLayerId: 'id-1' });

    button('+ Add layer').focus();
    click('+ Add layer');

    expect(onAdd).not.toHaveBeenCalled();
    expect(isUnavailable('+ Add layer')).toBe(true);
    expect(document.activeElement).toBe(button('+ Add layer'));
    expect(screen.getByText(`${count} of 10 layers (Free).`)).toBeTruthy();
    expect(limitNote().textContent).toBe('Free accounts can use 10 layers. Premium: 20.');
    expect(button('+ Add layer').getAttribute('aria-describedby')).toBe(limitNote().id);
    expect(screen.getAllByRole('listitem')).toHaveLength(count);
  });

  it('can add again when a layer is gone', () => {
    const { onAdd, update } = renderPanel({ layers: makeLayers(10), activeLayerId: 'id-1' });

    update({ layers: makeLayers(9) });
    click('+ Add layer');

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(limitNote().textContent).toBe('');
  });
});

describe('LayersPanel move', () => {
  it('moves the active layer, and not past the top or the bottom', () => {
    const { onMove, update } = renderPanel();
    click('Move up');
    click('Move down');
    expect(onMove.mock.calls).toEqual([
      ['b', 'up'],
      ['b', 'down'],
    ]);
    onMove.mockClear();

    update({ activeLayerId: 'c' });
    expect([isUnavailable('Move up'), isUnavailable('Move down')]).toEqual([true, false]);
    click('Move up');
    update({ activeLayerId: 'a' });
    expect([isUnavailable('Move up'), isUnavailable('Move down')]).toEqual([false, true]);
    click('Move down');
    expect(onMove).not.toHaveBeenCalled();
  });
});

describe('LayersPanel rename', () => {
  it('opens a focused field with the current name, at most 40 characters', () => {
    renderPanel();
    expect(nameField()).toBeNull();

    click('Rename');

    expect(nameField().value).toBe('Sketch');
    expect(nameField().maxLength).toBe(40);
    expect(document.activeElement).toBe(nameField());
  });

  it('saves once with Enter, not while typing, and goes back to the Rename button', () => {
    const { onRename } = renderPanel();
    click('Rename');
    type('S');
    type('Sky');
    expect(onRename).not.toHaveBeenCalled();

    // False means the browser's own action was stopped: otherwise Enter would also click the Rename
    // button that gets the focus, and open the field again.
    expect(fireEvent.keyDown(nameField(), { key: 'Enter' })).toBe(false);

    expect(onRename.mock.calls).toEqual([['b', 'Sky']]);
    expect(nameField()).toBeNull();
    expect(document.activeElement).toBe(button('Rename'));
  });

  it('saves once when the field loses focus, and leaves focus where the user went', () => {
    const { onRename } = renderPanel();
    click('Rename');
    type('Sky');

    fireEvent.blur(nameField());

    expect(onRename.mock.calls).toEqual([['b', 'Sky']]);
    expect(nameField()).toBeNull();
    expect(document.activeElement).not.toBe(button('Rename'));
  });

  it('cancels with Escape', () => {
    const { onRename } = renderPanel();
    click('Rename');
    type('Sky');

    fireEvent.keyDown(nameField(), { key: 'Escape' });

    expect(onRename).not.toHaveBeenCalled();
    expect(nameField()).toBeNull();
    expect(document.activeElement).toBe(button('Rename'));
  });

  it('leaves Enter to the keyboard while a word is being composed', () => {
    const { onRename } = renderPanel();
    click('Rename');

    fireEvent.keyDown(nameField(), { key: 'Enter', isComposing: true });

    expect(onRename).not.toHaveBeenCalled();
    expect(nameField()).toBeTruthy();
  });
});

describe('LayersPanel delete', () => {
  const layersWithDrawing = [LAYERS[0], makeLayer('b', 'Sketch', { shapes: [STROKE] })];
  const dialog = () => screen.queryByRole('alertdialog');

  it('deletes an empty layer without asking', () => {
    const { onDelete } = renderPanel();

    click('Delete');

    expect(dialog()).toBeNull();
    expect(onDelete.mock.calls).toEqual([['b']]);
  });

  it('asks before deleting a layer that has shapes', () => {
    const { onDelete } = renderPanel({ layers: layersWithDrawing });

    click('Delete');
    expect(onDelete).not.toHaveBeenCalled();
    expect(within(dialog()).getByRole('heading', { name: 'Delete "Sketch"?' })).toBeTruthy();
    expect(dialog().textContent).toContain('You can undo this.');
    click('Delete layer');

    expect(onDelete.mock.calls).toEqual([['b']]);
    expect(dialog()).toBeNull();
  });

  it('changes nothing when the question is cancelled, and focus returns to Delete', () => {
    const { onDelete } = renderPanel({ layers: layersWithDrawing });
    button('Delete').focus();
    click('Delete');

    click('Cancel');

    expect(dialog()).toBeNull();
    expect(onDelete).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button('Delete'));
  });

  it('cannot delete the last layer, and says why', () => {
    const { onDelete } = renderPanel({ layers: [layersWithDrawing[1]] });

    click('Delete');

    expect(isUnavailable('Delete')).toBe(true);
    expect(dialog()).toBeNull();
    expect(onDelete).not.toHaveBeenCalled();
    const note = document.getElementById(button('Delete').getAttribute('aria-describedby'));
    expect(note.textContent).toContain('at least one layer');
  });

  it('can change a locked layer', () => {
    const { onMove, onRename, onDelete } = renderPanel({
      layers: [LAYERS[0], makeLayer('b', 'Sketch', { locked: true }), LAYERS[2]],
    });

    click('Move up');
    click('Rename');
    type('Sky');
    fireEvent.keyDown(nameField(), { key: 'Enter' });
    click('Delete');

    expect([onMove, onRename, onDelete].map((handler) => handler.mock.calls.length)).toEqual([
      1, 1, 1,
    ]);
  });
});
