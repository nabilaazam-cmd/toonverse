import { useEffect, useId, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { getEpisode } from '../../api/episodes.js';
import { getSeries } from '../../api/series.js';
import Button from '../../components/ui/Button.jsx';
import FormError from '../../components/ui/FormError.jsx';
import NotFound from '../../components/ui/NotFound.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import DrawStep from '../canvas/DrawStep.jsx';
import { createEmptyScene } from '../canvas/utils/scene.js';
import NotesStep from '../notes/NotesStep.jsx';

// The episode workspace at /episodes/:episodeId/:step (Task 4.16), following wireframe 05:
// the frame around the creator flow. It loads one of the user's episodes
// (GET /api/episodes/:episodeId) and then its series (GET /api/series/:seriesId) for the title
// in the header "< Moonlit Bakery · Episode 3", and shows a stepper
// Notes → Draw → Panels → Preview → Publish. Each step has its own address, and every step is
// shown inside the same frame: moving to another step only changes the step area below the
// stepper, and the episode is not loaded again. Opening another episode starts afresh.
// States: loading, not found, error ("Try again" loads again), and the workspace itself.
//
// The drawing (Task 6.21) is kept here and not in the Draw step, because a step is removed from the page
// when another step opens. So the drawing is still there when the user comes back from the Notes step.
// It is only in memory: leaving the episode or reloading the page loses it. Phase 7 gives every panel its
// own drawing, and Phase 8 saves them.
//
// Not found: the API answers a missing episode and someone else's episode the same way
// (404 NOT_FOUND), and a badly formatted id with 400 VALIDATION_ERROR. All of them (and a
// series that has gone, for example deleted in another tab) show the same "Episode not found"
// page, which never says which case it was. The page itself never checks who owns the episode.
//
// An address with an unknown step (for example /episodes/:episodeId/foo) shows "Step not found"
// without asking the API for the episode. /episodes/:episodeId on its own goes to the Notes
// step (EpisodeWorkspaceRedirect below).
//
// On phones (wireframe README, "Phone width") the stepper becomes a "Step 1 of 5: Notes" button
// that opens the same five links; Escape closes it and puts the focus back on the button.
// ProtectedRoute (Task 3.25) only shows this page to a logged-in user.

const LOAD_ERROR_MESSAGE = "Couldn't load this episode.";
const NOT_FOUND_MESSAGE = "This episode doesn't exist, or it has been deleted.";
const STEP_NOT_FOUND_MESSAGE =
  "This step doesn't exist. An episode has the steps Notes, Draw, Panels, Preview and Publish.";

const BACK_LINK_CLASS =
  'inline-flex items-center gap-1 rounded text-sm text-accent hover:underline ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

const STEP_LINK_CLASS =
  'block rounded-full border border-ink px-4 py-2 text-center text-sm ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
// The current step is the dark pill of wireframe 05; the others are outlined.
const CURRENT_STEP_CLASS = 'bg-ink font-semibold text-paper';
const OTHER_STEP_CLASS = 'bg-paper text-ink hover:bg-ink/5';

// A placeholder for a step whose real screen comes in a later task.
function StepPlaceholder({ step }) {
  return <p className="mt-2 text-muted">Coming soon (Task {step.task})</p>;
}

// The five steps, in order. slug is the last part of the address; task is the task that builds
// the step. Each later task replaces its step's placeholder with the real component, which gets
// the step, the loaded episode and its series, and the drawing with the function that changes it.
// Notes (Task 5.4) and Draw (Task 6.21) are the real steps.
export const STEPS = [
  { slug: 'notes', label: 'Notes', task: '098', component: NotesStep },
  { slug: 'draw', label: 'Draw', task: '117', component: DrawStep },
  { slug: 'panels', label: 'Panels', task: '123', component: StepPlaceholder },
  { slug: 'preview', label: 'Preview', task: '165', component: StepPlaceholder },
  { slug: 'publish', label: 'Publish', task: '176', component: StepPlaceholder },
];

export function stepPath(episodeId, slug) {
  return `/episodes/${encodeURIComponent(episodeId)}/${slug}`;
}

// The heading's episode part: "Episode 3", or "Episode 3: The letter" when it has a title.
export function episodeHeading(episode) {
  return episode.title
    ? `Episode ${episode.number}: ${episode.title}`
    : `Episode ${episode.number}`;
}

function isNotFound(error) {
  return error?.code === 'NOT_FOUND' || error?.code === 'VALIDATION_ERROR';
}

// /episodes/:episodeId without a step: go to the Notes step, replacing this address in the
// browser history so Back does not return here.
export function EpisodeWorkspaceRedirect() {
  const { episodeId } = useParams();
  return <Navigate to={stepPath(episodeId, STEPS[0].slug)} replace />;
}

export default function EpisodeWorkspace() {
  const { episodeId, step } = useParams();
  const stepIndex = STEPS.findIndex((item) => item.slug === step);

  if (stepIndex === -1) {
    return (
      <NotFound
        title="Step not found"
        message={STEP_NOT_FOUND_MESSAGE}
        backTo={stepPath(episodeId, STEPS[0].slug)}
        backLabel="Go to the Notes step"
      />
    );
  }

  // key: opening another episode starts the workspace afresh, so nothing of the old one is
  // shown. Changing the step keeps the same workspace (and the loaded episode).
  return <WorkspaceContent key={episodeId} episodeId={episodeId} stepIndex={stepIndex} />;
}

function WorkspaceContent({ episodeId, stepIndex }) {
  // status: 'loading' | 'ready' | 'notFound' | 'error'.
  const [status, setStatus] = useState('loading');
  const [episode, setEpisode] = useState(null);
  const [series, setSeries] = useState(null);
  // The episode's one drawing, in the scene format of docs/data-model.md.
  const [scene, setScene] = useState(() => createEmptyScene());
  // Changing this number runs the loading effect again ("Try again").
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // active turns false when the page closes (or a newer load starts), so a late answer
    // never updates a page that is no longer shown.
    let active = true;
    // The episode first: it tells which series it belongs to.
    getEpisode(episodeId)
      .then(async (loadedEpisode) => {
        const loadedSeries = await getSeries(loadedEpisode.series);
        return [loadedEpisode, loadedSeries];
      })
      .then(
        ([loadedEpisode, loadedSeries]) => {
          if (!active) return;
          setEpisode(loadedEpisode);
          setSeries(loadedSeries);
          setStatus('ready');
        },
        (error) => {
          if (!active) return;
          setStatus(isNotFound(error) ? 'notFound' : 'error');
        },
      );
    return () => {
      active = false;
    };
  }, [episodeId, attempt]);

  function handleRetry() {
    setStatus('loading');
    setAttempt((current) => current + 1);
  }

  if (status === 'notFound') {
    return (
      <NotFound
        title="Episode not found"
        message={NOT_FOUND_MESSAGE}
        backTo="/dashboard"
        backLabel="Back to Dashboard"
      />
    );
  }

  const step = STEPS[stepIndex];
  const StepComponent = step.component;

  return (
    <main className="bg-paper px-4 py-8 text-ink">
      <div className="mx-auto max-w-5xl">
        {status !== 'ready' && (
          <>
            <Link to="/dashboard" className={BACK_LINK_CLASS}>
              <span aria-hidden="true">&lt; Dashboard</span>
              <span className="sr-only">Back to Dashboard</span>
            </Link>
            {/* Before the episode has loaded its number is not known, so screen readers get a
                plain "Episode" heading instead; sr-only keeps it off the screen. */}
            <h1 className="sr-only">Episode</h1>
          </>
        )}

        {status === 'loading' && (
          <div className="flex justify-center py-10 text-muted">
            <Spinner size="lg" label="Loading the episode" />
          </div>
        )}

        {status === 'error' && (
          <div className="mt-6 flex flex-col items-start gap-3">
            <FormError message={LOAD_ERROR_MESSAGE} className="w-full" />
            <Button variant="secondary" onClick={handleRetry}>
              Try again
            </Button>
          </div>
        )}

        {status === 'ready' && (
          <>
            {/* "< Moonlit Bakery · Episode 3" (wireframe 05). The series part goes back to the
                series page; screen readers hear "Back to Moonlit Bakery". */}
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <Link
                to={`/series/${encodeURIComponent(series.id)}`}
                className={`${BACK_LINK_CLASS} min-w-0 text-base font-semibold break-words`}
              >
                <span aria-hidden="true">&lt; {series.title}</span>
                <span className="sr-only">Back to {series.title}</span>
              </Link>
              <span aria-hidden="true" className="text-muted">
                ·
              </span>
              <h1 className="min-w-0 text-xl font-bold break-words">{episodeHeading(episode)}</h1>
            </div>

            <Stepper episodeId={episodeId} stepIndex={stepIndex} />

            <section
              aria-labelledby="workspace-step-heading"
              className="mt-6 rounded border border-dashed border-ink/30 px-4 py-8"
            >
              <h2 id="workspace-step-heading" className="text-lg font-bold">
                {step.label}
              </h2>
              <StepComponent
                step={step}
                episode={episode}
                series={series}
                scene={scene}
                onSceneChange={setScene}
              />
            </section>
          </>
        )}
      </div>
    </main>
  );
}

// The five step links. From the sm width up they are one row of pills; below it they are
// hidden behind a "Step N of 5" button that opens them as a list (a disclosure).
function Stepper({ episodeId, stepIndex }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef(null);
  const listId = useId();
  const current = STEPS[stepIndex];

  function closeMenu() {
    setMenuOpen(false);
    toggleRef.current?.focus();
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape' && menuOpen) {
      event.preventDefault();
      closeMenu();
    }
  }

  // Choosing a step from the open phone menu closes it. The focus goes back to the button,
  // because the link that had it is hidden with the list.
  function handleStepClick() {
    if (menuOpen) closeMenu();
  }

  return (
    <nav aria-label="Episode steps" className="mt-4" onKeyDown={handleKeyDown}>
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={menuOpen}
        aria-controls={listId}
        onClick={() => setMenuOpen((open) => !open)}
        className="flex w-full items-center justify-between rounded border border-ink bg-paper px-4 py-2 text-sm font-semibold text-ink hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:hidden"
      >
        <span>
          Step {stepIndex + 1} of {STEPS.length}: {current.label}
        </span>
        <span aria-hidden="true">{menuOpen ? '▲' : '▼'}</span>
      </button>

      <ol
        id={listId}
        className={`${menuOpen ? 'mt-2 flex' : 'hidden'} flex-col gap-2 sm:mt-0 sm:flex sm:flex-row`}
      >
        {STEPS.map((item, index) => {
          const isCurrent = index === stepIndex;
          return (
            <li key={item.slug} className="sm:flex-1">
              <Link
                to={stepPath(episodeId, item.slug)}
                aria-current={isCurrent ? 'step' : undefined}
                onClick={handleStepClick}
                className={`${STEP_LINK_CLASS} ${isCurrent ? CURRENT_STEP_CLASS : OTHER_STEP_CLASS}`}
              >
                {index + 1}. {item.label}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
