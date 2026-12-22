// The port a copy of the project serves its site on for browser tests. It is worked out from where the copy
// lives, so it is the same every run, two copies (such as worktrees) almost always get different ports and can
// run their tests at the same time, and it is never 4173, the port `npm run serve` uses. If two copies ever
// land on the same port, the second run stops with "port already in use", because a run never reuses a server.
import { createHash } from 'node:crypto';
import path from 'node:path';

const FIRST = 4200;
const COUNT = 800; // 4200..4999

/** This copy's browser test port, from the folder the copy lives in. */
export function testPort(checkout: string): number {
  const digest = createHash('sha256').update(path.resolve(checkout)).digest();
  return FIRST + (digest.readUInt16BE(0) % COUNT);
}
