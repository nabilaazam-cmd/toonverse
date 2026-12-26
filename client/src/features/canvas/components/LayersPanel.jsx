import { useEffect, useId, useRef, useState } from 'react';
import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';
import { PREMIUM_LIMITS } from '../../premium/limits.js';

// The layers panel (Task 6.13): lists the drawing's layers and changes them.
//
// It only shows the layers it is given and reports what the user asks for. CanvasEditor runs the
// scene actions, so each change is one undo step. Only the open rename field and the open delete
// question are kept here.
//
// The list shows the top layer first, although the scene stores the bottom layer first. Every row can
// select, hide and lock its layer. The buttons under the list change the active layer: they stay in
// the same place when layers move or disappear, so keyboard focus is never lost.
//
// Locking only stops drawing, so a locked layer can still be renamed, moved and deleted.
//
// At the layer limit (Task 6.14) only adding stops. A drawing that already has more layers than the
// limit keeps all of them. The texts say "Free" because everyone has the free limits until Task 11.6.

// The longest name the rename field accepts.
const MAX_NAME_LENGTH = 40;

// The same colours as the toolbar.
const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#33241D]';
const BUTTON = `rounded border border-[#EAD8CD] bg-white px-2 py-1.5 text-xs font-medium ${FOCUS}`;
const ENABLED = 'cursor-pointer hover:bg-[#FBE5D8]';
const DISABLED = 'cursor-not-allowed opacity-50';
const ROW = 'flex items-center gap-1 rounded border p-1';
const ROW_ACTIVE = 'border-[#33241D] bg-[#FBE5D8]';
const ROW_NOT_ACTIVE = 'border-[#EAD8CD] bg-white';

// A button that cannot be used right now is marked with aria-disabled instead of disabled. A browser
// takes focus away from a disabled button, for example from "Move up" when the layer reaches the top.
function PanelButton({ unavailable = false, onClick, children, ...rest }) {
  return (
    <button
      {...rest}
      type="button"
      aria-disabled={unavailable || undefined}
      onClick={unavailable ? undefined : onClick}
      className={`${BUTTON} ${unavailable ? DISABLED : ENABLED}`}
    >
      {children}
    </button>
  );
}

// The text field for a new name. Enter or leaving the field saves, Escape cancels. The name is
// reported once, at the end, so a rename is one undo step and not one per letter.
function RenameField({ name, onSave, onClose }) {
  const [text, setText] = useState(name);
  const inputRef = useRef(null);
  // Closing the field also makes it lose focus, which must not save a second time or after Escape.
  const closed = useRef(false);

  useEffect(() => {
    inputRef.current.focus();
    inputRef.current.select();
  }, []);

  function close({ save, byKeyboard }) {
    if (closed.current) {
      return;
    }
    closed.current = true;
    if (save) {
      onSave(text);
    }
    onClose({ byKeyboard });
  }

  function handleKeyDown(event) {
    // While a word is still being composed (for example in Japanese), these keys belong to the
    // keyboard's own word list.
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === 'Enter') {
      // Focus moves to the Rename button now, and the same key press would click it.
      event.preventDefault();
      close({ save: true, byKeyboard: true });
    } else if (event.key === 'Escape') {
      close({ save: false, byKeyboard: true });
    }
  }

  return (
    <input
      ref={inputRef}
      type="text"
      aria-label="Layer name"
      maxLength={MAX_NAME_LENGTH}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={() => close({ save: true, byKeyboard: false })}
      className={`min-w-0 flex-1 rounded border border-[#33241D]/60 bg-white px-2 py-1 text-sm ${FOCUS}`}
    />
  );
}

// Why nothing can be drawn on the layer, or an empty text when it can be.
function drawingNote({ name, visible, locked }) {
  if (!visible && locked) {
    return `${name} is hidden and locked. Show and unlock it to draw on it.`;
  }
  if (!visible) {
    return `${name} is hidden. Show it to draw on it.`;
  }
  return locked ? `${name} is locked. Unlock it to draw on it.` : '';
}

export default function LayersPanel({
  layers,
  activeLayerId,
  maxLayers,
  onSelect,
  onAdd,
  onRename,
  onMove,
  onVisibilityChange,
  onLockChange,
  onDelete,
}) {
  const headingId = useId();
  const lastLayerNoteId = useId();
  const limitNoteId = useId();
  const renameButtonRef = useRef(null);
  const [renamingId, setRenamingId] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const activeIndex = layers.findIndex((layer) => layer.id === activeLayerId);
  const activeLayer = layers[activeIndex];
  const isOnlyLayer = layers.length === 1;
  const isAtLimit = layers.length >= maxLayers;

  // After Enter or Escape, focus goes back to the button that opened the field. After a click or Tab
  // it stays where the user went.
  function handleRenameClose({ byKeyboard }) {
    setRenamingId(null);
    if (byKeyboard) {
      renameButtonRef.current?.focus();
    }
  }

  function handleDeleteClick() {
    if (activeLayer.shapes.length > 0) {
      setConfirmOpen(true);
    } else {
      onDelete(activeLayer.id);
    }
  }

  function handleDeleteConfirm() {
    setConfirmOpen(false);
    onDelete(activeLayer.id);
  }

  return (
    <section
      aria-labelledby={headingId}
      className="flex w-full flex-col gap-3 rounded-lg border border-[#EAD8CD] bg-[#FFFAF6] p-3 text-sm text-[#33241D] lg:w-64 lg:shrink-0"
    >
      <h3 id={headingId} className="font-semibold">
        Layers
      </h3>

      <ul aria-label="Layers, top to bottom" className="flex flex-col gap-1.5">
        {layers.toReversed().map((layer) => (
          <li
            key={layer.id}
            className={`${ROW} ${layer.id === activeLayerId ? ROW_ACTIVE : ROW_NOT_ACTIVE}`}
          >
            {layer.id === renamingId ? (
              <RenameField
                name={layer.name}
                onSave={(name) => onRename(layer.id, name)}
                onClose={handleRenameClose}
              />
            ) : (
              <button
                type="button"
                aria-pressed={layer.id === activeLayerId}
                title={layer.name}
                onClick={() => onSelect(layer.id)}
                className={`min-w-0 flex-1 cursor-pointer truncate rounded px-2 py-1.5 text-left ${FOCUS} ${
                  layer.id === activeLayerId ? 'font-semibold' : ''
                }`}
              >
                {layer.name}
              </button>
            )}
            <PanelButton
              aria-label={`${layer.visible ? 'Hide' : 'Show'} ${layer.name}`}
              onClick={() => onVisibilityChange(layer.id, !layer.visible)}
            >
              {layer.visible ? 'Hide' : 'Show'}
            </PanelButton>
            <PanelButton
              aria-label={`${layer.locked ? 'Unlock' : 'Lock'} ${layer.name}`}
              onClick={() => onLockChange(layer.id, !layer.locked)}
            >
              {layer.locked ? 'Unlock' : 'Lock'}
            </PanelButton>
          </li>
        ))}
      </ul>

      <PanelButton
        unavailable={isAtLimit}
        aria-describedby={isAtLimit ? limitNoteId : undefined}
        onClick={onAdd}
      >
        + Add layer
      </PanelButton>
      <div className="flex flex-col gap-1.5 text-xs">
        <p>
          {`${layers.length} of ${maxLayers} layers (Free).`}
          {!isAtLimit && ` Premium: ${PREMIUM_LIMITS.maxLayers}.`}
        </p>
        {/* Always on the page, so screen readers announce the text when it changes. */}
        <p
          id={limitNoteId}
          role="status"
          className={
            isAtLimit ? 'rounded border border-[#EAD8CD] bg-[#FBE5D8] p-2 font-medium' : undefined
          }
        >
          {isAtLimit &&
            `Free accounts can use ${maxLayers} layers. Premium: ${PREMIUM_LIMITS.maxLayers}.`}
        </p>
      </div>

      {activeLayer && (
        <div
          role="group"
          aria-label={`Change ${activeLayer.name}`}
          className="flex flex-wrap gap-1"
        >
          <PanelButton
            unavailable={activeIndex === layers.length - 1}
            onClick={() => onMove(activeLayer.id, 'up')}
          >
            Move up
          </PanelButton>
          <PanelButton
            unavailable={activeIndex === 0}
            onClick={() => onMove(activeLayer.id, 'down')}
          >
            Move down
          </PanelButton>
          <PanelButton ref={renameButtonRef} onClick={() => setRenamingId(activeLayer.id)}>
            Rename
          </PanelButton>
          <PanelButton
            unavailable={isOnlyLayer}
            aria-describedby={isOnlyLayer ? lastLayerNoteId : undefined}
            onClick={handleDeleteClick}
          >
            Delete
          </PanelButton>
        </div>
      )}

      {isOnlyLayer && (
        <p id={lastLayerNoteId} className="text-xs">
          A drawing needs at least one layer, so the last one cannot be deleted.
        </p>
      )}
      {/* Always on the page, like the limit text above. */}
      <p role="status" className="text-xs font-medium">
        {activeLayer ? drawingNote(activeLayer) : ''}
      </p>

      <ConfirmDialog
        open={confirmOpen}
        title={`Delete "${activeLayer?.name}"?`}
        message="This layer has drawings on it. You can undo this."
        confirmLabel="Delete layer"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setConfirmOpen(false)}
      />
    </section>
  );
}
