// Maze Design: measures how hard a grown maze is to solve blind, by rules about its shape alone, and says whether it suits a
// difficulty. Whole numbers only, so every device agrees. docs/maze-algorithm.md explains the counts and the limits.
// It follows the pin's path, as grow.ts does.
import type { Grid } from './grid.ts';
import { IN, OUT, back, stepsOn, type GrownMaze } from './grow.ts';
import { dialStep } from './levels.ts';

/**
 * What is counted along the way out. A trap is everything behind an opening that leads off it. Its slides are its straight
 * pieces, and its reach is its furthest row out, less the lowest row the way out still comes to.
 */
export interface Shape {
  /** Slides on the way out, the last pull included. */
  moves: number;
  pushes: number;
  /** Reach times size of the traps that tempt: those straight on at a turn, or beside a slide that isn't a pull. */
  lure: number;
  /** The same for the other traps. */
  quietLure: number;
  /** Slides in the traps that go straight on where the way out turns. */
  wrongSlides: number;
  /** Those of them entered by a pull. */
  runPast: number;
  /** Traps entered by a pull where the way out goes straight on. */
  falsePulls: number;
  /** At every turn, the slides of all traps so far. */
  behind: number;
  /** At every position, the size of all traps so far. */
  hidden: number;
  /** Slides in the traps that lead further out than the way out does there. */
  ahead: number;
  /** Slides in the traps on each side of the way out. */
  left: number;
  right: number;
  /** Difficulty for a player who keeps a map in their head. */
  score: number;
  /** Difficulty for a player who doesn't. */
  wander: number;
  /** Keeps out mazes that simple habits solve too fast. */
  trip: number;
}

/** How far out a direction leads, lowest first. */
const RANK = [0, 1, 2, 1];

/** Measures a grown maze. Measuring the next one overwrites the result. */
export function makeMeasure(grid: Pick<Grid, 'cols' | 'rows' | 'start'>): (maze: GrownMaze) => Shape {
  const { cols, rows } = grid;
  const cells = cols * rows;
  const [start] = grid.start;
  const steps = stepsOn(grid);
  const wanderDivisor = 3 * cells * (cols + rows);
  const rowOf = Uint8Array.from({ length: cells }, (_, p) => Math.floor(p / cols));
  // The way out, in the last places of these arrays: each position, the direction that leaves it, and the lowest row from there on.
  const way = new Int16Array(cells);
  const leaves = new Uint8Array(cells);
  const lowestRow = new Uint8Array(cells);
  // The ends of a trap still to look at.
  const ends = new Int16Array(cells);
  const enteredBy = new Uint8Array(cells);
  const shape: Shape = {
    moves: 0, pushes: 0, lure: 0, quietLure: 0, wrongSlides: 0, runPast: 0, falsePulls: 0, behind: 0, hidden: 0, ahead: 0, left: 0,
    right: 0, score: 0, wander: 0, trip: 0,
  };

  return ({ open, reachedBy, exit }) => {
    let first = cells;
    for (let p = exit, leaving = OUT; ; ) {
      first--;
      way[first] = p;
      leaves[first] = leaving;
      if (p === start) break;
      leaving = reachedBy[p];
      p -= steps[leaving];
    }
    const length = cells - 1 - first;
    let lowest = rows;
    for (let i = cells - 1; i >= first; i--) {
      lowest = Math.min(lowest, rowOf[way[i]]);
      lowestRow[i] = lowest;
    }

    let [moves, pushes, lure, quietLure, wrongSlides, runPast, falsePulls] = [1, 0, 0, 0, 0, 0, 0];
    let [behind, hidden, ahead, left, right] = [0, 0, 0, 0, 0];
    let [slidesSoFar, sizeSoFar] = [0, 0];
    for (let i = first + 1; i < cells; i++) {
      const p = way[i];
      const came = leaves[i - 1];
      const leaving = leaves[i];
      const turns = leaving !== came;
      const wayBack = back(came);
      if (turns) {
        moves++;
        if (leaving === IN) pushes++;
      }
      const traps = open[p] & ~(1 << wayBack) & ~(1 << leaving);
      if (traps) {
        // Turning right from the way out, what comes before the way back is on its right, and what comes after on its left.
        let onRight = true;
        for (let turn = 1; turn < 4; turn++) {
          const into = (leaving + turn) & 3;
          if (into === wayBack) {
            onRight = false;
            continue;
          }
          if (!((traps >> into) & 1)) continue;

          let slides = 1;
          let size = 0;
          let furthest = 0;
          let waiting = 1;
          ends[0] = p + steps[into];
          enteredBy[0] = into;
          while (waiting) {
            const q = ends[--waiting];
            const entered = enteredBy[waiting];
            size++;
            if (rowOf[q] > furthest) furthest = rowOf[q];
            const on = open[q] & ~(1 << back(entered));
            for (let d = 0; d < 4; d++) {
              if (!((on >> d) & 1)) continue;
              if (d !== entered) slides++;
              ends[waiting] = q + steps[d];
              enteredBy[waiting++] = d;
            }
          }

          const straightOn = turns && into === came;
          const weight = (furthest - lowestRow[i]) * size;
          if (straightOn || leaving !== OUT) lure += weight;
          else quietLure += weight;
          if (straightOn) {
            wrongSlides += slides;
            if (into === OUT) runPast += slides;
          }
          if (into === OUT && !turns) falsePulls++;
          if (RANK[into] < RANK[leaving]) ahead += slides;
          if (onRight) right += slides;
          else left += slides;
          slidesSoFar += slides;
          sizeSoFar += size;
        }
      }
      hidden += sizeSoFar;
      if (turns) behind += slidesSoFar;
    }

    shape.moves = moves;
    shape.pushes = pushes;
    shape.lure = lure;
    shape.quietLure = quietLure;
    shape.wrongSlides = wrongSlides;
    shape.runPast = runPast;
    shape.falsePulls = falsePulls;
    shape.behind = behind;
    shape.hidden = hidden;
    shape.ahead = ahead;
    shape.left = left;
    shape.right = right;
    shape.score = 6 * lure + 70 * runPast + 460 * pushes + behind;
    shape.wander = Math.floor((200 * (2 * hidden + length * length)) / wanderDivisor) + 3 * wrongSlides;
    shape.trip = moves + 2 * Math.min(ahead, wrongSlides, left, right);
    return shape;
  };
}

// The scores wanted at each step of the dial.
const SCORES = [1175, 1850, 2475, 3100, 3600, 4100, 4600, 5050, 5500, 5950, 6400, 6850, 7300];
const WANDERS = [103, 125, 145, 164, 180, 195, 208, 218, 228, 238, 248, 257, 266];

/** After this many tries without a fitting maze, the limits loosen by one notch. */
const PATIENCE = 30_000;

/** Whether a maze is as hard as the dial says, at this try. */
export function suits({ score, wander, trip, quietLure, falsePulls }: Shape, dial: number, attempt: number): boolean {
  const notch = Math.floor(attempt / PATIENCE);
  const wantedScore = SCORES[dialStep(dial)];
  const wantedWander = WANDERS[dialStep(dial)];
  return Math.abs(score - wantedScore) <= Math.floor((wantedScore * (6 + 2 * notch)) / 100)
    && Math.abs(wander - wantedWander) <= Math.floor((wantedWander * (8 + 2 * notch)) / 100)
    && trip >= 21 + (3 * dial) / 20 - notch
    && quietLure <= Math.floor((15 * dial * (5 + notch)) / 5)
    && (falsePulls >= 1 || notch >= 5);
}
