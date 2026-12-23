// The full download holds everything for the present in one zip, named after the seed used. If any part doesn't load,
// nothing is saved, so the Maker never prints from half a kit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assembleGiftBox } from '../../src/application/maker-session/index.ts';
import { bowByLetter, PARTS_DIR } from '../../src/domain/print-kit/index.ts';
import { partFiles } from '../../src/domain/maker-session/index.ts';

const bow = bowByLetter('A')!;
const own = [{ name: '3_Card_drawer_seed70.stl', bytes: new Uint8Array([1]) }];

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

test("the zip is named for the seed and holds the run's files, every part and the print notes", async () => {
  const asked: string[] = [];
  const fetchFile = async (url: string) => {
    asked.push(url);
    return new Uint8Array([2]);
  };
  const box = await assembleGiftBox({ seed: 70, bow, own, fetchFile, signal: new AbortController().signal });
  assert.equal(box.name, 'Gift_Card_Slide_and_Seek_seed70.zip');
  assert.deepEqual(asked, partFiles(bow).map((name) => PARTS_DIR + name), "every part comes from the site's own folder");
  assert.deepEqual(zipNames(box.bytes), ['3_Card_drawer_seed70.stl', ...partFiles(bow), 'Print_notes.txt']);
});

test('a part that does not load means no zip at all', async () => {
  const fetchFile = async (url: string) => {
    if (url.endsWith('2_Box_base.stl')) throw new Error('not loaded');
    return new Uint8Array([2]);
  };
  await assert.rejects(assembleGiftBox({ seed: 70, bow, own, fetchFile, signal: new AbortController().signal }));
});
