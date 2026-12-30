// What the Maker is told about the name on the gift tag, and the tag that carries it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assembleFile } from '../../src/application/maker-session/index.ts';
import { tagInBrief, whyRefused } from '../../src/domain/maker-session/index.ts';
import { FIRST_CHOICE, TAGS, baseById, bowById, layOutName, tidyName, withName } from '../../src/domain/print-kit/index.ts';

const [NO_TAG, UNDER_BOW, HANGING] = TAGS;

test('a refusal names at most three characters, and suggests only what would help', () => {
  const characters = (...these: string[]) => whyRefused({ ok: false, why: 'characters', characters: these }, these.join(''));
  assert.match(characters('王'), /^We can't engrave 王\. /);
  assert.match(characters('王', '🎀', 'Ω'), /^We can't engrave 王, 🎀 or Ω\. /);
  assert.match(characters('王', '🎀', 'Ω', 'Д'), /^We can't engrave 王, 🎀, Ω and others\. /);

  const tooLong = (name: string, fitsUnderBow = false) => whyRefused({ ok: false, why: 'too-long', fitsUnderBow }, name);
  assert.match(tooLong('Bartholomew'), /press Enter/, 'one word could be split by hand');
  assert.doesNotMatch(tooLong('Bartholomew Fitzwilliam'), /press Enter/, 'splitting was tried already');
  assert.doesNotMatch(tooLong('Bartho\nlomew'), /press Enter/, 'it is split already');
  assert.match(tooLong('Charlotte', true), /pick the tag under the bow, where it fits/);
});

test('a closed heading holds the name on one line, and only for a tag', () => {
  assert.equal(tagInBrief(HANGING, 'Mum\nDad'), 'Hanging tag, "Mum Dad"');
  assert.equal(tagInBrief(HANGING, ''), 'Hanging tag');
  assert.equal(tagInBrief(NO_TAG, 'Mum'), 'No tag');
});

test('only spaces and empty lines are no name, and a very long one is refused', () => {
  assert.equal(tidyName(' \t\n\u00a0\n'), '');
  assert.equal(tidyName(' Mum \t &\u00a0Dad \n\n'), 'Mum & Dad');
  for (const invisible of ['\u200b', '\u200d', '\u200e', '\u00ad', '\u2060']) assert.equal(tidyName(`Zoë${invisible}`), 'Zoë', 'pasted, and never seen');
  const family = '👨\u200d👩\u200d👧';
  assert.equal(tidyName(family), family, 'the same characters hold an emoji together');
  assert.deepEqual(layOutName('i'.repeat(101), 'under-bow'), { ok: false, why: 'too-long', fitsUnderBow: false });
});

test('a tag with a name is a new one, and the blank tag stays blank', () => {
  for (const blank of [UNDER_BOW, HANGING]) {
    const before = JSON.stringify(blank);
    const named = withName(blank, new Uint8Array([1]));
    assert.equal(JSON.stringify(blank), before);
    const [strap, namedStrap] = [blank, named].map(({ parts }) => parts.slice(0, -1));
    assert.deepEqual(namedStrap, strap, 'a strap has no name on it');
    assert.notEqual(named.parts.at(-1)!.file, blank.parts.at(-1)!.file);
  }
  assert.throws(() => withName(NO_TAG, 'not yet'), /no tag/);
});

test('the tag is saved alone as it was engraved, and never before it is', async () => {
  const save = (tag: typeof HANGING) => assembleFile('tag', {
    seed: 70, bow: bowById('rosette')!, base: baseById('hidden')!, tag, extras: [], colours: FIRST_CHOICE.colours,
    own: [], signal: new AbortController().signal, fetchFile: () => assert.fail('the site has no such file'),
  });
  const bytes = new Uint8Array([1, 2, 3]);
  assert.deepEqual(await save(withName(HANGING, bytes)), { name: '5_Hanging_tag_engraved_print_face_down.stl', bytes });
  await assert.rejects(save(withName(HANGING, 'not yet')), /not been engraved/);
  await assert.rejects(save(HANGING), /site's own files/);
});
