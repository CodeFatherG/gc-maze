// The full download holds everything for the present in one zip, named after the seed used. If any part doesn't load,
// nothing is saved, so the Maker never prints from half a kit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assembleGiftBox } from '../../src/application/maker-session/index.ts';
import { baseById, bowById, PARTS_DIR } from '../../src/domain/print-kit/index.ts';
import { partFiles } from '../../src/domain/maker-session/index.ts';

const bow = bowById('rosette')!;
const base = baseById('window')!;
const own = [{ name: '3_Card_drawer_sparse_seed70.stl', bytes: new Uint8Array([1]) }];

/** The names of the files in a zip, read from its central directory. */
function zipNames(zip: Uint8Array): string[] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const names: string[] = [];
  for (let i = 0; i + 46 <= zip.length; i++) {
    if (view.getUint32(i, true) !== 0x02014b50) continue;
    const length = view.getUint16(i + 28, true);
    names.push(new TextDecoder().decode(zip.subarray(i + 46, i + 46 + length)));
  }
  return names;
}

test("the zip is named for its kind of maze and the seed, and holds the run's files, every part, the print notes and the licence", async () => {
  const asked: string[] = [];
  const fetchFile = async (url: string) => {
    asked.push(url);
    return new Uint8Array([2]);
  };
  const box = await assembleGiftBox({ seed: 70, bow, base, own, fetchFile, signal: new AbortController().signal });
  assert.equal(box.name, 'Gift_Card_Slide_and_Seek_sparse_seed70.zip');
  assert.deepEqual(asked, partFiles(bow, base).map((name) => PARTS_DIR + name), "every part comes from the site's own folder");
  assert.deepEqual(zipNames(box.bytes), ['3_Card_drawer_sparse_seed70.stl', ...partFiles(bow, base), 'Print_notes.txt', 'LICENSE.txt']);
  assert.deepEqual(asked.filter((url) => url.includes('Box_base')), [`${PARTS_DIR}2_Box_base_cutout_peek.stl`], 'only the chosen base');
});

test('a dense present is named dense and holds the dense base', async () => {
  const asked: string[] = [];
  const fetchFile = async (url: string) => {
    asked.push(url);
    return new Uint8Array([2]);
  };
  const dense = baseById('window', 'dense')!;
  const box = await assembleGiftBox({ seed: 70, bow, base: dense, own: [], fetchFile, signal: new AbortController().signal });
  assert.equal(box.name, 'Gift_Card_Slide_and_Seek_dense_seed70.zip');
  assert.deepEqual(asked.filter((url) => url.includes('Box_base')), [`${PARTS_DIR}2_Box_base_cutout_peek_dense.stl`]);
});

test('a part that does not load means no zip at all', async () => {
  const fetchFile = async (url: string) => {
    if (url.endsWith('2_Box_base_cutout_peek.stl')) throw new Error('not loaded');
    return new Uint8Array([2]);
  };
  await assert.rejects(assembleGiftBox({ seed: 70, bow, base, own, fetchFile, signal: new AbortController().signal }));
});
