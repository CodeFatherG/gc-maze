// Print Kit files: the site serves exactly the supplied parts, and a small picture of each base, bow and tag.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { baseById, basesFor, bowById, BOWS, boxParts, TAGS } from '../src/domain/print-kit/index.ts';
import { extents, LOWER_MIN, manifold, shapeDifference, stlToManifold } from './support/stl-check.ts';
import { logoOutline } from './support/logo.ts';
import { sha256, SUPPLIED } from './support/supplied-parts.ts';

const PARTS = new URL('../site/fixed_parts/', import.meta.url);
const THUMBS = new URL('thumbs/', PARTS);

test('site serves exactly the supplied parts, byte for byte', () => {
  const served = fs.readdirSync(PARTS).filter((f) => f.toLowerCase().endsWith('.stl')).sort();
  assert.deepEqual(served, Object.keys(SUPPLIED).sort(), 'the served STLs are the supplied set');
  for (const [file, digest] of Object.entries(SUPPLIED)) {
    assert.equal(sha256(fs.readFileSync(new URL(file, PARTS))), digest, `${file} is unchanged`);
  }
});

test('each dense base is its sparse twin with a smaller, square pin and nothing else changed', async () => {
  const M = await manifold();
  const read = (file: string) => stlToManifold(fs.readFileSync(new URL(file, PARTS)), LOWER_MIN);
  for (const [i, dense] of basesFor('dense').entries()) {
    const { name, part: { file } } = basesFor('sparse')[i];
    const [ours, twin] = [await read(dense.part.file), await read(file)];
    const nearPin = M.Manifold.cube([6, 6, 6]).translate([-3, 4, 2.4]); // within 3 mm of the pin's middle, above the floor
    assert.ok(shapeDifference(ours.subtract(nearPin), twin.subtract(nearPin)) < 1e-3, `${name}: the same away from the pin`);
    const { min, size } = extents(ours.intersect(nearPin));
    [-0.925, 6.075, 2.4].forEach((mm, axis) => assert.ok(Math.abs(min[axis] - mm) < 1e-3, `${name}: pin starts at ${min}`));
    [1.85, 1.85, 1.2].forEach((mm, axis) => assert.ok(Math.abs(size[axis] - mm) < 1e-3, `${name}: pin is ${size} mm`));
    assert.ok(Math.abs(ours.intersect(nearPin).volume() - 1.85 * 1.85 * 1.2) < 1e-3, `${name}: the pin is a plain block`);
  }
});

test('every base has the logo underneath, the right way round from below', async () => {
  const M = await manifold();
  // Seen from above it is mirrored, so it reads right from below. Its top points at the corner of the base.
  const logo = (await logoOutline(14)).mirror([1, 0]).rotate(45).extrude(0.4).translate([-38.25, 89.5, 0]);
  const corner = M.Manifold.cube([16, 16, 0.6]).translate([-46.25, 81.5, 0]);
  const bases = [...basesFor('sparse'), ...basesFor('dense')];
  assert.equal(bases.length, 6);
  for (const { name, part: { file } } of bases) {
    const base = await stlToManifold(fs.readFileSync(new URL(file, PARTS)), LOWER_MIN);
    const engraved = corner.subtract(base);
    assert.equal(engraved.decompose().length, 11, `${name}: stripes`);
    const difference = shapeDifference(engraved, logo);
    assert.ok(difference < 0.05, `${name} (${file}) differs from the logo by ${difference} mm³`);
  }
});

test('the cash cover is flat apart from the logo in the middle of its top, as big and as deep as the drawer has it', async () => {
  const cover = await stlToManifold(fs.readFileSync(new URL('3_Cash_cover_print_flat.stl', PARTS)));
  // It lies as in the drawer, its back end at the top of the file, so a turned or mirrored logo doesn't match.
  const logo = (await logoOutline(19)).extrude(0.4).translate([53.98 / 2, 85.6 / 2, 0.4]);
  const cut = cover.hull().subtract(cover);
  const difference = shapeDifference(cut, logo);
  assert.ok(difference < 0.05, `what is cut from it differs from the logo by ${difference} mm³`);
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

test('a picture of each sparse and dense base, ten bows and each choice of tag exist as PNGs under 300 KB in all, each drawn from the files the site serves', () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  let total = 0;
  const digests = new Set<string>();
  const bases = [...basesFor('sparse'), ...basesFor('dense')];
  assert.equal(bases.length, 6);
  for (const { name, part, picture } of bases) {
    const buf = fs.readFileSync(new URL(`../site/${picture}`, import.meta.url));
    assert.ok(buf.subarray(0, 8).equals(PNG), `${picture} is a PNG`);
    // The picture tool records which base it drew, so a picture of an older base is noticed.
    assert.equal(pngText(buf, 'Source'), sha256(fs.readFileSync(new URL(part.file, PARTS))), `${picture} shows the served ${name}`);
    digests.add(pictureDigest(buf));
    total += buf.length;
  }
  assert.equal(BOWS.length, 10);
  for (const bow of BOWS) {
    const buf = fs.readFileSync(new URL(`bow-${bow.id}.png`, THUMBS));
    assert.ok(buf.subarray(0, 8).equals(PNG), `bow-${bow.id}.png is a PNG`);
    // The picture tool records which files it drew, so a picture of an older bow is noticed.
    const drawn = bow.files.map(({ file }) => sha256(fs.readFileSync(new URL(file, PARTS)))).join(' ');
    assert.equal(pngText(buf, 'Source'), drawn, `bow-${bow.id}.png shows the served ${bow.name}`);
    digests.add(pictureDigest(buf));
    total += buf.length;
  }
  for (const tag of TAGS) {
    const buf = fs.readFileSync(new URL(`../site/${tag.picture}`, import.meta.url));
    assert.ok(buf.subarray(0, 8).equals(PNG), `${tag.picture} is a PNG`);
    // It shows the top of the box: the lid, the ribbon, the tag or disc, and the rosette.
    const inPicture = boxParts(baseById('hidden')!, tag).filter(({ name }) => !['Box base', 'Twist pin'].includes(name));
    const drawn = [...inPicture, ...bowById('rosette')!.files].map(({ file }) => sha256(fs.readFileSync(new URL(file, PARTS)))).join(' ');
    assert.equal(pngText(buf, 'Source'), drawn, `${tag.picture} shows the served parts`);
    digests.add(pictureDigest(buf));
    total += buf.length;
  }
  // From below, a hidden floor looks the same whichever maze is in it.
  assert.equal(digests.size, bases.length + BOWS.length + TAGS.length - 1, 'every picture is different, apart from the two hidden floors');
  const [sparse, dense] = [basesFor('sparse'), basesFor('dense')].map((of) => pictureDigest(fs.readFileSync(new URL(`../site/${of[0].picture}`, import.meta.url))));
  assert.equal(sparse, dense, 'the two hidden floors look the same');
  assert.ok(total < 300 * 1024, `thumbnails total ${total} bytes`);
});
