// The Maker's link must bring back the exact seed, label style and kind of maze it was made with, survive what chat apps do to links,
// and never pass off a damaged seed as a different maze.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LABEL_STYLES } from '../../src/domain/drawer-production/label.ts';
import { MAZE_KINDS } from '../../src/domain/maze-design/index.ts';
import { linkQuery, readLink } from '../../src/domain/maker-session/link.ts';

test('a link names its seed and label style', () => {
  assert.equal(linkQuery(70, 'binary'), '?seed=70&label=binary');
  assert.equal(linkQuery(11893, 'hex'), '?seed=11893&label=hex');
  assert.equal(linkQuery(70, 'binary', 'sparse'), '?seed=70&label=binary', 'links sent before there were dense mazes stay as they were');
  assert.equal(linkQuery(70, 'binary', 'dense'), '?seed=70&label=binary&maze=dense');
});

test('a link reads back as the maze it was made from', () => {
  for (const seed of [0, 70, 65535]) {
    for (const labelStyle of LABEL_STYLES) {
      for (const mazeKind of MAZE_KINDS) {
        assert.deepEqual(readLink(linkQuery(seed, labelStyle, mazeKind)), { kind: 'maze', seed, labelStyle, mazeKind });
      }
    }
  }
});

test('a good seed is accepted, with binary dots when the style is missing or unknown, and sparse when the kind is', () => {
  for (const query of ['?seed=70', '?seed=70&label=', '?seed=70&label=braille', '?seed=70&label=HEX', '?seed=0070', '?x=1&seed=70', '?seed=70&maze=', '?seed=70&maze=DENSE', '?seed=70&maze=huge']) {
    assert.deepEqual(readLink(query), { kind: 'maze', seed: 70, labelStyle: 'binary', mazeKind: 'sparse' }, query);
  }
});

test('a missing or bad seed makes the link unusable', () => {
  for (const query of ['?seed=', '?seed=abc', '?seed=65536', '?seed=-1', '?seed=1.5', '?seed=0x46', '?seed=70%00', '?label=hex', '?seed=abc&maze=dense']) {
    assert.deepEqual(readLink(query), { kind: 'unusable' }, query);
  }
});

test('a link holds its seed in decimal only, whatever the seed box also reads', () => {
  for (const query of ['?seed=2E75h', '?seed=h2E75', '?seed=0x2E75', '?seed=0010+1110+0111+0101', '?seed=0010%201110%200111%200101']) {
    assert.deepEqual(readLink(query), { kind: 'unusable' }, query);
  }
  assert.deepEqual(readLink('?seed=0000000000001010'), { kind: 'maze', seed: 1010, labelStyle: 'binary', mazeKind: 'sparse' });
});

test('an address without a seed or a style is not a link to a maze', () => {
  for (const query of ['', '?', '?utm_source=chat']) assert.deepEqual(readLink(query), { kind: 'none' }, query);
});

test('when a value is repeated, the first counts', () => {
  assert.deepEqual(readLink('?seed=70&seed=71&label=hex&label=decimal'), { kind: 'maze', seed: 70, labelStyle: 'hex', mazeKind: 'sparse' });
});
