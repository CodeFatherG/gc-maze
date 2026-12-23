import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { zipFiles, crc32 } from '../../src/infrastructure/maker-session/zip.ts';

const enc = (s: string) => new TextEncoder().encode(s);

test('CRC-32 matches the standard check value', () => {
  assert.equal(crc32(enc('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array()), 0);
});

/** What Python's zipfile reads from the zip. */
interface Unzipped {
  bad: string | null;
  names: string[];
  data: string[];
  dates: number[][];
  methods: number[];
}

function unzip(bytes: Uint8Array): Unzipped {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-'));
  const file = path.join(dir, 'a.zip');
  fs.writeFileSync(file, bytes);
  const script = 'import json,sys,zipfile\nz=zipfile.ZipFile(sys.argv[1])\nprint(json.dumps({"bad":z.testzip(),"names":z.namelist(),"data":[z.read(n).decode("latin1") for n in z.namelist()],"dates":[list(i.date_time) for i in z.infolist()],"methods":[i.compress_type for i in z.infolist()]}))';
  const out: Unzipped = JSON.parse(execFileSync('python3', ['-I', '-c', script, file], { encoding: 'utf8' }));
  fs.rmSync(dir, { recursive: true });
  return out;
}

test('an empty zip is valid', () => {
  assert.deepEqual(unzip(zipFiles([])).names, []);
});

test('entries keep their names, bytes and order, stored uncompressed', () => {
  const date = new Date(2026, 11, 21, 9, 30, 42);
  const out = unzip(zipFiles([{ name: 'a.stl', bytes: enc('solid') }, { name: 'b.png', bytes: enc('') }], date));
  assert.equal(out.bad, null);
  assert.deepEqual(out.names, ['a.stl', 'b.png']);
  assert.deepEqual(out.data, ['solid', '']);
  assert.deepEqual(out.methods, [0, 0]);
  assert.deepEqual(out.dates[0], [2026, 12, 21, 9, 30, 42]);
});

test('binary content survives', () => {
  const bytes = Uint8Array.from({ length: 1000 }, (_, i) => (i * 37) % 256);
  const out = unzip(zipFiles([{ name: 'x.bin', bytes }]));
  assert.deepEqual(Uint8Array.from(out.data[0], (c) => c.charCodeAt(0)), bytes);
});
