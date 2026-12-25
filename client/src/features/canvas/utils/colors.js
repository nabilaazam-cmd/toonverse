// Colours for the brush (Task 6.12): the ready-made colours and the list of recently used ones.
// Colours are '#rrggbb', like the stroke colours in the scene format (docs/data-model.md).

// The 12 preset colours: first black, white, grey, brown and light skin, then the bright colours.
// The first one is the brush's starting colour.
export const PRESET_COLORS = Object.freeze(
  [
    { name: 'Black', value: '#111111' },
    { name: 'White', value: '#ffffff' },
    { name: 'Grey', value: '#6b7280' },
    { name: 'Brown', value: '#8b5e3c' },
    { name: 'Light skin', value: '#f2c9a1' },
    { name: 'Red', value: '#e53935' },
    { name: 'Orange', value: '#fb8c00' },
    { name: 'Yellow', value: '#fdd835' },
    { name: 'Green', value: '#43a047' },
    { name: 'Blue', value: '#1e88e5' },
    { name: 'Purple', value: '#8e24aa' },
    { name: 'Pink', value: '#f48fb1' },
  ].map(Object.freeze),
);

// How many recently used colours are kept.
export const MAX_RECENT_COLORS = 8;

// Whether two colours are the same. '#ABCDEF' and '#abcdef' are.
export function isSameColor(first, second) {
  return first.toLowerCase() === second.toLowerCase();
}

// The recent colours after using one: it goes first, appears only once, and the oldest colour drops
// out when there are too many. Returns a new list; the given one is not changed.
export function addRecentColor(recentColors, color) {
  const others = recentColors.filter((recent) => !isSameColor(recent, color));
  return [color.toLowerCase(), ...others].slice(0, MAX_RECENT_COLORS);
}
