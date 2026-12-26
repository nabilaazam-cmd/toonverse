import { useEffect, useEffectEvent } from 'react';

// The canvas editor's keyboard shortcuts (Task 6.15): Ctrl+Z undoes, and Ctrl+Shift+Z or Ctrl+Y redoes.
//
// They work wherever the focus is on the page, because clicking on the drawing leaves the focus
// nowhere in particular. There are two exceptions:
// - While text is being typed, for example a layer's new name: there, these keys belong to the text.
//   Sliders and the colour input hold no text, so the shortcuts work on them.
// - While a dialog is open. "Delete this layer?" is about the active layer, and an undo behind the
//   dialog could make another layer active, which would then be the one deleted.
//
// The browser's own action for these keys is stopped even when there is nothing to undo or redo.
// Otherwise the browser could undo text in a field that was used earlier.

// The kinds of <input> that hold no text.
const INPUTS_WITHOUT_TEXT = [
  'button',
  'checkbox',
  'color',
  'file',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
];

function isTextField(element) {
  return (
    element.tagName === 'TEXTAREA' ||
    (element.tagName === 'INPUT' && !INPUTS_WITHOUT_TEXT.includes(element.type)) ||
    Boolean(element.isContentEditable)
  );
}

// 'undo', 'redo' or null. Ctrl with Alt is left alone: on Windows it is also AltGr, which types
// characters. The key is a capital letter with Shift or Caps Lock.
function shortcutFor({ key, ctrlKey, shiftKey, altKey, metaKey }) {
  if (!ctrlKey || altKey || metaKey) {
    return null;
  }
  const letter = key?.toLowerCase();
  if (letter === 'z') {
    return shiftKey ? 'redo' : 'undo';
  }
  return letter === 'y' && !shiftKey ? 'redo' : null;
}

export default function useKeyboardShortcuts({ onUndo, onRedo }) {
  const handleKeyDown = useEffectEvent((event) => {
    const shortcut = shortcutFor(event);
    if (
      !shortcut ||
      event.defaultPrevented ||
      isTextField(event.target) ||
      document.querySelector('[aria-modal="true"]')
    ) {
      return;
    }
    event.preventDefault();
    if (shortcut === 'undo') {
      onUndo();
    } else {
      onRedo();
    }
  });

  useEffect(() => {
    const listener = (event) => handleKeyDown(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);
}
