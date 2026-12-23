// The licence is a plain text file that reads the same in any editor, on a computer or a phone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { licenceText } from '../../src/domain/print-kit/licence.ts';

test('the licence file has lines of at most 80 characters, ended by CRLF, the last one included', () => {
  const text = licenceText();
  assert.ok(text.endsWith('\r\n'));
  for (const line of text.slice(0, -2).split('\r\n')) {
    assert.doesNotMatch(line, /[\r\n]/);
    assert.ok(line.length <= 80, `"${line}" is ${line.length} long`);
  }
});
