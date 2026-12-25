// One line of text per maze. The SHA-256 of every seed's line, in order, is the algorithm's fingerprint: any change to
// any maze changes it. It runs inside the browser test's bundle, so it imports nothing at run time.
import type { LaidOutMaze } from '../../src/domain/maze-design/maze.ts';

/** `seed,moves,pushes,exitCol,right,down` and a newline; right and down have a 1 for each open edge, row by row. */
export function fingerprintLine({ seed, mazeKind, stats, exitCol, isOpen }: LaidOutMaze): string {
  const [cols, rows] = mazeKind === 'dense' ? [7, 22] : [5, 15];
  let right = '';
  let down = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      right += isOpen([c, r], [c + 1, r]) ? '1' : '0';
      down += isOpen([c, r], [c, r + 1]) ? '1' : '0';
    }
  }
  return `${seed},${stats.moves},${stats.pushes},${exitCol},${right},${down}\n`;
}
