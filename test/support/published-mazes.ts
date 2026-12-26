// The maze algorithm's published examples and fingerprints (test/fixtures/README.md says where they come from).
import fs from 'node:fs';
import type { MazeKind } from '../../src/domain/maze-design/index.ts';

interface Example {
  seed: number;
  dial: number;
  try: number;
  moves: number;
  pushes: number;
  wrongSlides: number;
  exitCol: number;
  route: string;
}
interface Published {
  /** Every seed's line (fingerprint.ts), hashed. */
  fingerprint: string;
  /** The same for every 32nd seed: 0, 32, 64 and so on. */
  sampleFingerprint: string;
  examples: Example[];
}

export const publishedMazes: Record<MazeKind, Published> = JSON.parse(
  fs.readFileSync(new URL('../fixtures/seed-mazes.json', import.meta.url), 'utf8'),
);

/** The everyday sample is every seed this far apart. It has every difficulty, and mazes that needed looser limits. */
export const SAMPLE_STEP = 32;
