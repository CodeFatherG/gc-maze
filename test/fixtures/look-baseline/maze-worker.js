// Runs maze requests off the page's main thread so the page stays responsive.
// In:  { seed: number, search: boolean }
// Out: { type: 'progress', seed } (throttled) … then { type: 'done', outcome } (plain data only)
import { requestMaze } from './maze/maze.js';

const PROGRESS_EVERY_MS = 100;

self.onmessage = ({ data }) => {
  let last = performance.now();
  const onTry = (seed) => {
    const now = performance.now();
    if (now - last >= PROGRESS_EVERY_MS) {
      last = now;
      self.postMessage({ type: 'progress', seed });
    }
  };
  const outcome = requestMaze({ seed: data.seed, search: data.search }, { onTry });
  self.postMessage({ type: 'done', outcome: toPlain(outcome) });
};

/** Outcomes carry the maze (with its isOpen function); send only what the page shows. */
function toPlain(outcome) {
  const { maze, ...rest } = outcome;
  if (!maze) return rest;
  return {
    ...rest,
    exitCol: maze.exitCol,
    moveSequence: maze.moveSequence,
    stats: { ...maze.stats },
  };
}
