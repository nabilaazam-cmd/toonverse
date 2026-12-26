import { useEffect, useEffectEvent, useRef, useState } from 'react';

// The canvas editor's keyboard shortcuts (Task 6.15): Ctrl+Z undoes, and Ctrl+Shift+Z or Ctrl+Y redoes.
// Holding Space (Task 6.17) is in useSpaceHeld, below.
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

// Whether a key pressed here belongs to something else: a text field, an open dialog, or whatever has
// already handled it.
function isKeyTaken(event) {
  return (
    event.defaultPrevented ||
    isTextField(event.target) ||
    Boolean(document.querySelector('[aria-modal="true"]'))
  );
}

export default function useKeyboardShortcuts({ onUndo, onRedo }) {
  const handleKeyDown = useEffectEvent((event) => {
    const shortcut = shortcutFor(event);
    if (!shortcut || isKeyTaken(event)) {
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

// Whether Space is held down to pan (Task 6.17).
//
// Only a press that starts while the pointer is over the canvas counts. Anywhere else Space keeps its
// normal job, such as pressing the focused button. Over the canvas that job is stopped until the key
// is released: a click on Eraser leaves the focus on its button, and Space would press it again.
//
// A press during a stroke does not pan, not even after the stroke: that takes a new press.
export function useSpaceHeld({ isOverCanvas, isDrawing }) {
  const [isHeld, setIsHeld] = useState(false);
  // Whether the current press started over the canvas, so that its repeats and its release are ours.
  const isOurPress = useRef(false);

  function release() {
    isOurPress.current = false;
    setIsHeld(false);
  }

  const handleKeyDown = useEffectEvent((event) => {
    if (event.key !== ' ') {
      return;
    }
    // A key that is held down sends more keydown events, marked as repeats.
    if (!event.repeat) {
      const hasModifier = event.ctrlKey || event.altKey || event.metaKey;
      isOurPress.current = isOverCanvas && !hasModifier && !isKeyTaken(event);
      setIsHeld(isOurPress.current && !isDrawing);
    }
    if (isOurPress.current) {
      event.preventDefault();
    }
  });

  const handleKeyUp = useEffectEvent((event) => {
    if (event.key === ' ' && isOurPress.current) {
      // Some browsers press a focused button on release.
      event.preventDefault();
      release();
    }
  });

  // When the window loses the focus, the release of the key goes to another window.
  const handleBlur = useEffectEvent(release);

  useEffect(() => {
    const keyDown = (event) => handleKeyDown(event);
    const keyUp = (event) => handleKeyUp(event);
    const blur = () => handleBlur();
    document.addEventListener('keydown', keyDown);
    document.addEventListener('keyup', keyUp);
    window.addEventListener('blur', blur);
    return () => {
      document.removeEventListener('keydown', keyDown);
      document.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', blur);
    };
  }, []);

  return isHeld;
}
