// The maze worker: runs Maker Session's runs off the page's main thread, so the page stays responsive. It only relays:
// a run request in (protocol.ts), the drawer phases and then the outcome out, with the files' bytes transferred.
import { prepareRuns, runMaze } from '../../../application/maker-session/run.ts';
import type { RunOutcome } from '../../../domain/maker-session/index.ts';
import { serveRuns, send } from './protocol.ts';

// Warm up as soon as the worker starts, so the first run is quick.
prepareRuns();

serveRuns(async (request) => {
  // Anything that throws in an async handler never reaches the page's onerror, so every failure is answered here;
  // otherwise the page would wait forever with Generate disabled.
  try {
    const outcome = await runMaze(request, { onPhase: (phase) => send({ type: 'phase', phase }) });
    send({ type: 'done', outcome }, filesOf(outcome));
  } catch {
    send({ type: 'done', outcome: { kind: 'error' } });
  }
});

/** The files' bytes, moved to the page rather than copied. */
function filesOf(outcome: RunOutcome): ArrayBuffer[] {
  if (outcome.kind !== 'accepted') return [];
  const { drawer, sheet } = outcome;
  return [drawer?.released ? drawer.file : undefined, sheet?.file, sheet?.cashFile].filter((f) => f !== undefined).map(({ bytes }) => bytes);
}
