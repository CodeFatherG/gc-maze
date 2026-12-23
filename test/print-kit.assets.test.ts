// Print Kit files: the site serves exactly the supplied parts, and a small picture of each base and bow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { BASES, BOWS } from '../src/domain/print-kit/index.ts';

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

/** A PNG's chunks, in order. */
function pngChunks(png: Buffer): Array<{ type: string; data: Buffer }> {
  const chunks: Array<{ type: string; data: Buffer }> = [];
  for (let at = 8; at + 12 <= png.length; at += 12 + png.readUInt32BE(at)) {
    chunks.push({ type: png.toString('latin1', at + 4, at + 8), data: png.subarray(at + 8, at + 8 + png.readUInt32BE(at)) });
  }
  return chunks;
}

/** The text a PNG carries under `keyword`, or undefined. */
function pngText(png: Buffer, keyword: string): string | undefined {
  for (const { type, data } of pngChunks(png)) {
    if (type !== 'tEXt') continue;
    const [key, text] = data.toString('latin1').split('\0');
    if (key === keyword) return text;
  }
  return undefined;
}

/** Fingerprint of the picture alone, without its text, so the same picture with another source still counts as the same. */
const pictureDigest = (png: Buffer) => sha256(Buffer.concat(pngChunks(png).filter(({ type }) => type !== 'tEXt').map(({ data }) => data)));

test('three base pictures and ten bow thumbnails exist as PNGs under 300 KB in all, each drawn from the files the site serves', () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  let total = 0;
  const digests = new Set<string>();
  assert.equal(BASES.length, 3);
  for (const { id, name, part } of BASES) {
    const buf = fs.readFileSync(new URL(`base-${id}.png`, THUMBS));
    assert.ok(buf.subarray(0, 8).equals(PNG), `base-${id}.png is a PNG`);
    // The picture tool records which base it drew, so a picture of an older base is noticed.
    assert.equal(pngText(buf, 'Source'), sha256(fs.readFileSync(new URL(part.file, PARTS))), `base-${id}.png shows the served ${name}`);
    digests.add(pictureDigest(buf));
    total += buf.length;
  }
  assert.equal(BOWS.length, 10);
  for (const bow of BOWS) {
    const letter = bow.letter.toLowerCase();
    const buf = fs.readFileSync(new URL(`bow-${letter}.png`, THUMBS));
    assert.ok(buf.subarray(0, 8).equals(PNG), `bow-${letter}.png is a PNG`);
    // The picture tool records which files it drew, so a picture of an older bow is noticed.
    const drawn = bow.files.map(({ file }) => sha256(fs.readFileSync(new URL(file, PARTS)))).join(' ');
    assert.equal(pngText(buf, 'Source'), drawn, `bow-${letter}.png shows the served ${bow.name}`);
    digests.add(pictureDigest(buf));
    total += buf.length;
  }
  assert.equal(digests.size, 3 + BOWS.length, 'every picture is different');
  assert.ok(total < 300 * 1024, `thumbnails total ${total} bytes`);
});
