// The Maker's link must bring back the exact seed and label style it was made with, survive what chat apps do to links,
// and never pass off a damaged seed as a different maze.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LABEL_STYLES } from '../../src/domain/drawer-production/label.ts';
import { linkQuery, readLink } from '../../src/domain/maker-session/link.ts';

test('a link names its seed and label style', () => {
  assert.equal(linkQuery(70, 'binary'), '?seed=70&label=binary');
  assert.equal(linkQuery(11893, 'hex'), '?seed=11893&label=hex');
});

test('a link reads back as the maze it was made from', () => {
  for (const seed of [0, 70, 65535]) {
    for (const labelStyle of LABEL_STYLES) {
      assert.deepEqual(readLink(linkQuery(seed, labelStyle)), { kind: 'maze', seed, labelStyle });
    }
  }
});

test('a good seed is accepted, with binary dots when the style is missing or unknown', () => {
  for (const query of ['?seed=70', '?seed=70&label=', '?seed=70&label=braille', '?seed=70&label=HEX', '?seed=0070', '?x=1&seed=70']) {
    assert.deepEqual(readLink(query), { kind: 'maze', seed: 70, labelStyle: 'binary' }, query);
  }
});

test('a missing or bad seed makes the link unusable', () => {
  for (const query of ['?seed=', '?seed=abc', '?seed=65536', '?seed=-1', '?seed=1.5', '?seed=0x46', '?seed=70%00', '?label=hex']) {
    assert.deepEqual(readLink(query), { kind: 'unusable' }, query);
  }
});

test('an address without a seed or a style is not a link to a maze', () => {
  for (const query of ['', '?', '?utm_source=chat']) assert.deepEqual(readLink(query), { kind: 'none' }, query);
});

test('when a value is repeated, the first counts', () => {
  assert.deepEqual(readLink('?seed=70&seed=71&label=hex&label=decimal'), { kind: 'maze', seed: 70, labelStyle: 'hex' });
});
