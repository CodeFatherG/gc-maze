// Timings the browser tests take of the site. How long something takes depends on the machine and on what else it is
// doing, so a test never judges a time: it records it, and timings-reporter.ts keeps it with the run's other timings.
import { test } from '@playwright/test';

/** How many times to measure one thing, so a stall on the machine stands out from the rest. */
export const MEASUREMENTS = 5;

/** The kind of note recordTimings leaves on a test, for the reporter to find. */
export const TIMING = 'timing';

/** What a timing note holds, as JSON. */
export interface Timings {
  what: string;
  ms: readonly number[];
}

/** Record what the running test measured, in the order taken, and print it. With no measurements, it records nothing. */
export function recordTimings(what: string, ms: readonly number[]): void {
  if (ms.length === 0) return;
  test.info().annotations.push({ type: TIMING, description: JSON.stringify({ what, ms } satisfies Timings) });
  const median = [...ms].sort((a, b) => a - b)[Math.floor(ms.length / 2)];
  console.log(`${what}: median ${Math.round(median)} ms (measured ${ms.map(Math.round).join(', ')} ms)`);
}
