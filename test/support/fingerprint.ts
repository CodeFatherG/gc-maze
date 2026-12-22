// One line of text per maze, the same in Node and in the browser. The SHA-256 of every seed's line, in order, is the
// algorithm's fingerprint: any change to any maze changes it. Runs in both places, so it imports nothing at run time.
import type { LaidOutMaze } from '../../src/maze/maze.ts';

/** `seed,moves,pushes,exitCol,right,down` and a newline; right and down have a 1 for each open edge, row by row. */
export function fingerprintLine({ seed, stats, exitCol, isOpen }: LaidOutMaze): string {
  let right = '';
  let down = '';
  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 5; c++) {
      right += isOpen([c, r], [c + 1, r]) ? '1' : '0';
      down += isOpen([c, r], [c, r + 1]) ? '1' : '0';
    }
  }
  return `${seed},${stats.moves},${stats.pushes},${exitCol},${right},${down}\n`;
}
