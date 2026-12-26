// Every seed makes exactly its published maze, sparse and dense, so no Maker is ever told a seed can't be used and a noted
// seed always gives the same present. Staging and Release (EVERYTHING=1) make every maze there is; other runs make every
// 32nd, which has every difficulty.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import type { MazeKind } from '../src/domain/maze-design/index.ts';
import type { CheckedSeed, SeedShareToCheck } from './support/check-seeds.ts';
import { publishedMazes, SAMPLE_STEP } from './support/published-mazes.ts';

const EVERY_SEED = process.env.EVERYTHING === '1';
const STEP = EVERY_SEED ? 1 : SAMPLE_STEP;
const SHARES = 4;

const checkShare = (workerData: SeedShareToCheck): Promise<CheckedSeed[]> =>
  new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./support/check-seeds.ts', import.meta.url), { workerData });
    worker.once('message', resolve);
    worker.once('error', reject);
    worker.once('exit', () => reject(new Error('the check stopped without a result')));
  });

const checked: Record<MazeKind, CheckedSeed[]> = { sparse: [], dense: [] };
const countBy = (seeds: CheckedSeed[], key: 'dial' | 'route'): Map<number | string, number> => {
  const counts = new Map<number | string, number>();
  for (const seed of seeds) counts.set(seed[key], (counts.get(seed[key]) ?? 0) + 1);
  return counts;
};

before(async () => {
  for (const mazeKind of ['sparse', 'dense'] as const) {
    const shares = await Promise.all(
      Array.from({ length: SHARES }, (_, i) => checkShare({ mazeKind, first: i * STEP, step: SHARES * STEP })),
    );
    checked[mazeKind] = shares.flat().sort((a, b) => a.seed - b.seed);
  }
});

for (const [mazeKind, dials, alone, mostSharing] of [['sparse', 7, 62125, 8], ['dense', 13, 65499, 3]] as const) {
  test(`${mazeKind}: each seed's maze can be solved in one way, opens with a pull and has the stats it says`, () => {
    const wrong = checked[mazeKind].filter(({ problem }) => problem);
    assert.equal(checked[mazeKind].length, 65536 / STEP);
    assert.equal(wrong.length, 0, `${wrong.length} seeds are wrong, such as:\n${wrong.slice(0, 5).map((s) => `seed ${s.seed}: ${s.problem}`).join('\n')}`);
  });

  test(`${mazeKind}: the mazes are the published ones`, () => {
    const made = createHash('sha256').update(checked[mazeKind].map(({ line }) => line).join('')).digest('hex');
    const { fingerprint, sampleFingerprint } = publishedMazes[mazeKind];
    assert.equal(made, EVERY_SEED ? fingerprint : sampleFingerprint);
    assert.equal(countBy(checked[mazeKind], 'dial').size, dials, 'every difficulty is among them');
  });

  test(`${mazeKind}: few seeds share a way out`, { skip: !EVERY_SEED && 'needs every seed (EVERYTHING=1)' }, () => {
    // Someone who has solved one present should not know the way out of the next.
    const seedsPerRoute = [...countBy(checked[mazeKind], 'route').values()];
    const own = seedsPerRoute.filter((seeds) => seeds === 1).length;
    assert.ok(own >= alone, `only ${own} seeds have a way out of their own`);
    assert.ok(Math.max(...seedsPerRoute) <= mostSharing, `${Math.max(...seedsPerRoute)} seeds share one way out`);
  });
}
