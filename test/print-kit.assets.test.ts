// Print Kit files: the site serves exactly the supplied parts, and a small thumbnail for each bow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';

const PARTS = new URL('../site/fixed_parts/', import.meta.url);
const THUMBS = new URL('thumbs/', PARTS);
const expected: Record<string, string> = JSON.parse(fs.readFileSync(new URL('./fixtures/fixed-parts.sha256.json', import.meta.url), 'utf8'));
const sha256 = (buf: Buffer) => crypto.createHash('sha256').update(buf).digest('hex');

test('site serves exactly the supplied parts, byte for byte', () => {
  const served = fs.readdirSync(PARTS).filter((f) => f.toLowerCase().endsWith('.stl')).sort();
  assert.deepEqual(served, Object.keys(expected).sort(), 'the served STLs are the supplied set');
  for (const [file, digest] of Object.entries(expected)) {
    assert.equal(sha256(fs.readFileSync(new URL(file, PARTS))), digest, `${file} is unchanged`);
  }
});

test('ten bow thumbnails exist as PNGs under 300 KB in all', () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  let total = 0;
  for (const letter of 'abcdefghij') {
    const buf = fs.readFileSync(new URL(`bow-${letter}.png`, THUMBS));
    assert.ok(buf.subarray(0, 8).equals(PNG), `bow-${letter}.png is a PNG`);
    total += buf.length;
  }
  assert.ok(total < 300 * 1024, `thumbnails total ${total} bytes`);
});
