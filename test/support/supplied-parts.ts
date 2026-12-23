// The box and bow parts must reach the Maker exactly as they were supplied, so tests compare files with their recorded
// digests.
import crypto from 'node:crypto';
import fs from 'node:fs';

export const sha256 = (bytes: Uint8Array) => crypto.createHash('sha256').update(bytes).digest('hex');

/** The SHA-256 digest of every supplied part, by file name. */
export const SUPPLIED: Readonly<Record<string, string>> = JSON.parse(
  fs.readFileSync(new URL('../fixtures/fixed-parts.sha256.json', import.meta.url), 'utf8'),
);
