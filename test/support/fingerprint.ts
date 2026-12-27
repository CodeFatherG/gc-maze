// One line of text per maze. The SHA-256 of the seeds' lines, in order, is the algorithm's fingerprint: any change to
// any maze changes it. It runs inside the browser test's bundle, so it imports nothing at run time.
import type { LaidOutMaze } from '../../src/domain/maze-design/maze.ts';

/**
 * `seed,dial,try,exitColumn,right,down` and a newline; right and down have a 1 for each open edge, row by row. The published
 * lines follow the pin's path in the drawer, which goes left where the drawer goes right, so their columns run the other way.
 */
export function fingerprintLine({ seed, mazeKind, difficulty, attempt, exitCol, isOpen }: LaidOutMaze): string {
  const [cols, rows] = mazeKind === 'dense' ? [7, 22] : [5, 15];
  const mirrored = (c: number) => cols - 1 - c;
  let right = '';
  let down = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      right += isOpen([mirrored(c), r], [mirrored(c + 1), r]) ? '1' : '0';
      down += isOpen([mirrored(c), r], [mirrored(c), r + 1]) ? '1' : '0';
    }
  }
  return `${seed},${difficulty.dial},${attempt},${mirrored(exitCol)},${right},${down}\n`;
}
