// The episode table on the series page (Task 4.13), following wireframe 04 ("Series page").
// Read-only for now: number, title, status and last saved. The Actions column (Open, Publish,
// Up, Down, Delete) and inline rename come with the episode actions (Task 4.14) and later
// tasks, which add them here.
// episodes: the list from GET /api/series/:seriesId/episodes, already sorted by number.
// Numbers are shown as they are: they can have gaps after a delete (docs/api.md).
//
// On a phone (wireframe 04, D5) each row becomes a small card: number and title on top,
// status and last saved below; the column headings are then only read by screen readers.
// Changing how a table is laid out can make some browsers forget it is a table, so every part
// also has its table role written out (role="table", "row", "columnheader", "cell").

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// The status tag colours of wireframe 04: draft grey, published green, unpublished amber.
// The word is always shown, so the colour is never the only clue.
const STATUS_STYLES = {
  draft: 'border-muted/60 bg-ink/5 text-muted',
  published: 'border-green-600 bg-green-50 text-green-800',
  unpublished: 'border-amber-500 bg-amber-50 text-amber-800',
};

// "Last saved" in the wording of wireframe 04. Within a day: "just now", "5 minutes ago",
// "2 hours ago". Older: "13 Nov, 09:55", with the year when it is not this year
// ("13 Nov 2025, 09:55"). A time in the future (a clock difference) counts as "just now".
export function formatLastSaved(isoDate, now = new Date()) {
  const date = new Date(isoDate);
  const elapsed = now.getTime() - date.getTime();

  if (elapsed < MINUTE) return 'just now';
  if (elapsed < HOUR) {
    const minutes = Math.floor(elapsed / MINUTE);
    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  }
  if (elapsed < DAY) {
    const hours = Math.floor(elapsed / HOUR);
    return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  }

  const sameYear = date.getFullYear() === now.getFullYear();
  const day = date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${day}, ${time}`;
}

function StatusTag({ status }) {
  return (
    <span
      className={`inline-block rounded-full border px-2 py-0.5 text-xs font-semibold ${STATUS_STYLES[status] ?? STATUS_STYLES.draft}`}
    >
      {status}
    </span>
  );
}

const HEADER_CELL = 'px-3 py-2 text-left font-semibold';

export default function EpisodeList({ episodes }) {
  return (
    <table role="table" className="w-full border-collapse text-sm">
      {/* sr-only on a phone: the cards need no headings on screen, screen readers still get them. */}
      <thead role="rowgroup" className="sr-only sm:not-sr-only sm:table-header-group">
        <tr role="row" className="border-b border-ink/15 bg-ink/5">
          <th role="columnheader" scope="col" className={`${HEADER_CELL} w-12`}>
            #
          </th>
          <th role="columnheader" scope="col" className={HEADER_CELL}>
            Title
          </th>
          <th role="columnheader" scope="col" className={HEADER_CELL}>
            Status
          </th>
          <th role="columnheader" scope="col" className={HEADER_CELL}>
            Last saved
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup" className="block sm:table-row-group">
        {episodes.map((episode) => (
          <tr
            role="row"
            key={episode.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-ink/15 px-3 py-3 sm:table-row sm:p-0"
          >
            <td role="cell" className="font-semibold sm:table-cell sm:px-3 sm:py-3">
              {episode.number}
            </td>
            {/* basis-[70%]: on a phone the title takes the first line, pushing the rest below. */}
            <td
              role="cell"
              className="min-w-0 flex-1 basis-[70%] break-words sm:table-cell sm:px-3 sm:py-3"
            >
              {episode.title ? episode.title : <span className="text-muted">(untitled)</span>}
            </td>
            <td role="cell" className="sm:table-cell sm:px-3 sm:py-3">
              <StatusTag status={episode.status} />
            </td>
            <td role="cell" className="text-muted sm:table-cell sm:px-3 sm:py-3">
              {episode.lastSavedAt ? (
                <time dateTime={episode.lastSavedAt}>{formatLastSaved(episode.lastSavedAt)}</time>
              ) : (
                'Not saved yet'
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
