// Maze Design: the random numbers mazes are made from (sfc32), the same in every browser. Each try of a seed has streams of
// its own, one for each use.
import type { Grid } from './grid.ts';

/** What a stream is for. The numbers are part of the algorithm: another one gives other mazes. */
export const GROWING = 1;
export const EXIT = 4;

const WARM_UP = 15;

export interface RandomStream {
  /** Go to the start of the stream for this try and use. */
  restart(seed: number, attempt: number, use: number): void;
  /** The next number: whole, from 0 to n - 1. */
  below(n: number): number;
}

/** One stream, restarted for every try rather than made again: a seed can take tens of thousands of tries. */
export function makeRandomStream({ cols, rows }: Pick<Grid, 'cols' | 'rows'>): RandomStream {
  let [a, b, c, d] = [0, 0, 0, 0];
  /** The top 16 bits of the next number. */
  const next = (): number => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 16;
  };
  return {
    restart(seed, attempt, use) {
      a = (seed + (attempt & 0xffff) * 0x10000) | 0;
      b = cols * 256 + rows + (attempt >>> 16) * 0x10000;
      c = use;
      d = 1;
      for (let i = 0; i < WARM_UP; i++) next();
    },
    below: (n) => (next() * n) >>> 16,
  };
}
