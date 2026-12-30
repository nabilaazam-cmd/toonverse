// Names for downloaded files (Task 9.8), such as 'moonlit-cafe-ep-3.pdf'.

// A title as lowercase words joined by hyphens, using only a-z and 0-9 so that the name works on
// every computer. Returns '' when nothing in the title can be used, such as a title in Urdu.
function slugify(title) {
  return (
    title
      // Splits an accented letter into the plain letter and its accent, so that 'é' becomes 'e'
      // when the accent is removed on the next line.
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      // Apostrophes go without leaving a gap: "Maya's" becomes 'mayas', not 'maya-s'.
      .replace(/['’]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  );
}

// The name of an exported episode. extension is 'png' or 'pdf', without the dot.
// If the title has nothing to use, the episode number alone still makes a readable name.
export function exportFileName(seriesTitle, episodeNumber, extension) {
  const slug = slugify(seriesTitle);
  const name = slug ? `${slug}-ep-${episodeNumber}` : `episode-${episodeNumber}`;
  return `${name}.${extension}`;
}
