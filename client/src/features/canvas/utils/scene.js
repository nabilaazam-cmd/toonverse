// Helpers for the scene: the drawing inside one panel, in the Toonverse scene format
// (docs/data-model.md, "Scene: the drawing inside a panel", frozen by Task 6.3).
// The scene is plain data about layers and shapes; it is not Konva's own stage.toJSON() output.

// Format version 1 of the scene format (#39 D-1).
export const SCENE_FORMAT_VERSION = 1;

// Every panel is 800 pixels wide (D9); its height is 200–2400 pixels.
export const PANEL_WIDTH = 800;
export const DEFAULT_PANEL_HEIGHT = 1200;

// A new panel's scene: the panel's size and one empty, visible, unlocked layer
// (docs/data-model.md: "A new panel starts with one empty layer").
export function createEmptyScene({ width = PANEL_WIDTH, height = DEFAULT_PANEL_HEIGHT } = {}) {
  return {
    formatVersion: SCENE_FORMAT_VERSION,
    width,
    height,
    layers: [
      {
        id: crypto.randomUUID(),
        name: 'Layer 1',
        visible: true,
        locked: false,
        opacity: 1,
        shapes: [],
      },
    ],
  };
}
