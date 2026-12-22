// The verdict for checks that time the site. One measurement can't tell a slow site from a test machine that
// stalled for a moment, so each check takes several and is judged on their median.
import assert from 'node:assert/strict';

/** How many measurements a timing check takes: two stalls can't fail it, three slow ones do. */
export const MEASUREMENTS = 5;

/** Fail unless the median of the measurements is under the limit. Pass or fail, print them all in the order taken. */
export function assertMedianUnder(what: string, limitMs: number, measuredMs: readonly number[]): void {
  assert.equal(measuredMs.length, MEASUREMENTS, `${what}: needs ${MEASUREMENTS} measurements, got ${measuredMs.length}`);
  assert.ok(
    measuredMs.every((ms) => Number.isFinite(ms) && ms >= 0),
    `${what}: invalid measurement in ${measuredMs.join(', ')}`,
  );
  const median = [...measuredMs].sort((a, b) => a - b)[(MEASUREMENTS - 1) / 2];
  const line = `${what}: median ${shown(median)} ms, limit ${limitMs} ms (measured ${measuredMs.map(shown).join(', ')} ms)`;
  console.log(line);
  assert.ok(median < limitMs, line);
}

/** Rounded for reading; the verdict uses the exact value. */
const shown = (ms: number) => Math.round(ms * 10) / 10;
