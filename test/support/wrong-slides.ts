// Counts a maze's "wrong slides past a turn" from its openings alone, with none of the site's own code, so a mistake there
// can't hide itself.
import type { Cell, LaidOutMaze } from '../../src/domain/maze-design/maze.ts';

type Step = readonly [dc: number, dr: number];
const STEPS: readonly Step[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const PULL = STEPS[0];
const go = ([c, r]: Cell, [dc, dr]: Step): Cell => [c + dc, r + dr];
const same = (a: Step, b: Step) => a[0] === b[0] && a[1] === b[1];
const isBack = (a: Step, b: Step) => a[0] === -b[0] && a[1] === -b[1];

/** The straight slides in the false path entered at `cell` by `step`, its first one included. */
function slidesIn(isOpen: LaidOutMaze['isOpen'], cell: Cell, step: Step): number {
  let slides = 1;
  const ends: Array<{ cell: Cell; step: Step }> = [{ cell, step }];
  for (const at of ends) {
    for (const next of STEPS) {
      if (isBack(next, at.step) || !isOpen(at.cell, go(at.cell, next))) continue;
      if (!same(next, at.step)) slides++;
      ends.push({ cell: go(at.cell, next), step: next });
    }
  }
  return slides;
}

/** Slides in false paths that carry straight on where the way out turns. The last pull, out of the box, is part of the way out. */
export function countWrongSlides({ route, isOpen }: Pick<LaidOutMaze, 'route' | 'isOpen'>): number {
  let wrong = 0;
  for (let i = 1; i < route.length; i++) {
    const [cell, before, after] = [route[i], route[i - 1], route[i + 1]];
    const came: Step = [cell[0] - before[0], cell[1] - before[1]];
    const out: Step = after ? [after[0] - cell[0], after[1] - cell[1]] : PULL;
    if (!same(came, out) && isOpen(cell, go(cell, came))) wrong += slidesIn(isOpen, go(cell, came), came);
  }
  return wrong;
}
