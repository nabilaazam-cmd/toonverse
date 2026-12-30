import { describe, expect, it } from 'vitest';
import { exportFileName } from './fileName.js';

// Task 9.8: readable names for downloaded episodes.

describe('exportFileName', () => {
  it('joins the title, the episode number and the extension', () => {
    expect(exportFileName('Series Title', 3, 'pdf')).toBe('series-title-ep-3.pdf');
  });

  it('works for PNG as well as PDF', () => {
    expect(exportFileName('Moonlit', 12, 'png')).toBe('moonlit-ep-12.png');
    expect(exportFileName('Moonlit', 12, 'pdf')).toBe('moonlit-ep-12.pdf');
  });

  it.each([
    ['several spaces', 'The   Last  Train', 'the-last-train-ep-1.pdf'],
    ['spaces at the ends', '  Moonlit  ', 'moonlit-ep-1.pdf'],
    ['symbols between words', 'Fire & Ice: Part #2', 'fire-ice-part-2-ep-1.pdf'],
    ['symbols at the ends', '***Moonlit!!!', 'moonlit-ep-1.pdf'],
    ['hyphens already in the title', 'Spider - Girl', 'spider-girl-ep-1.pdf'],
    [
      'characters not allowed in file names',
      'a/b\\c:d*e?f"g<h>i|j',
      'a-b-c-d-e-f-g-h-i-j-ep-1.pdf',
    ],
    ['a straight apostrophe', "Maya's  World!!", 'mayas-world-ep-1.pdf'],
    ['a curly apostrophe', 'Maya’s World', 'mayas-world-ep-1.pdf'],
    ['an emoji', 'Moon 🌙 Light', 'moon-light-ep-1.pdf'],
    ['only digits', '2050', '2050-ep-1.pdf'],
  ])('handles %s', (_description, title, expected) => {
    expect(exportFileName(title, 1, 'pdf')).toBe(expected);
  });

  it('replaces accented letters with plain ones', () => {
    expect(exportFileName('Moonlit Café', 3, 'pdf')).toBe('moonlit-cafe-ep-3.pdf');
    // The same letter typed as 'e' followed by a separate accent.
    expect(exportFileName('Moonlit Cafe\u0301', 3, 'pdf')).toBe('moonlit-cafe-ep-3.pdf');
    expect(exportFileName('ÉLAN Über Niño', 3, 'pdf')).toBe('elan-uber-nino-ep-3.pdf');
  });

  it('keeps the English part of a title that mixes Urdu and English', () => {
    expect(exportFileName('چاند Moon', 2, 'pdf')).toBe('moon-ep-2.pdf');
    expect(exportFileName('Moon چاند Light', 2, 'png')).toBe('moon-light-ep-2.png');
  });

  it.each([
    ['is only in Urdu', 'چاند'],
    ['has several Urdu words', 'چاند کی روشنی'],
    ['has only symbols', '!!!'],
    ['has only an emoji', '🌙'],
    ['is empty', ''],
  ])('uses the episode number alone when the title %s', (_description, title) => {
    expect(exportFileName(title, 3, 'pdf')).toBe('episode-3.pdf');
    expect(exportFileName(title, 3, 'png')).toBe('episode-3.png');
  });
});
