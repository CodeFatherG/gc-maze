// Print Kit: what each plate is called in the slicer: the parts on it, then its colour (BR-35).
import type { PrintColour } from './colours.ts';
import { basesFor, BOWS, boxParts, capital, DRAWER, inSentence, TAGS } from './print-kit.ts';

const FIXED = TAGS.flatMap((tag) => boxParts(basesFor('sparse')[0], tag)); // a dense base has the same name

/** Parts that go by one name when a plate has all of those in the present. */
const GROUPS = [
  { called: ['box'], parts: new Set([DRAWER, ...FIXED].filter(({ colour }) => colour === 'box').map(({ name }) => name)) },
  {
    called: ['ribbon', 'bow'],
    parts: new Set([
      ...FIXED.filter(({ colour }) => colour === 'ribbon').map(({ name }) => name),
      ...BOWS.flatMap(({ files }) => files.map(({ what }) => what)),
    ]),
  },
];

/** A name lists this many parts or groups. A longer list is cut to one fewer, and says how many parts are left. */
const MOST = 3;

/**
 * The name of a plate with these parts `on` it, the biggest first, out of `all` the parts in the project. No two plates of a project get
 * the same one, as each name starts with a part or group that is only on that plate.
 */
export function plateName(on: readonly string[], all: readonly string[], colour: PrintColour): string {
  const listed: Array<{ called: readonly string[]; parts: number }> = [];
  const done = new Set<string>();
  for (const name of on) {
    if (done.has(name)) continue;
    const whole = GROUPS.find(({ parts }) => parts.has(name) && all.every((other) => !parts.has(other) || on.includes(other)));
    const together = whole ? on.filter((other) => whole.parts.has(other)) : [name];
    for (const each of together) done.add(each);
    listed.push({ called: whole?.called ?? [inSentence(name)], parts: together.length });
  }
  const shown = listed.length > MOST ? listed.slice(0, MOST - 1) : listed;
  const more = on.length - shown.reduce((sum, { parts }) => sum + parts, 0);
  const words = shown.flatMap(({ called }) => called);
  if (more) words.push(`${more} more`);
  const list = words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0];
  // A colour the Maker picked has its code in brackets already, so only the code is given.
  return `${capital(list)} (${colour.name.includes(colour.code) ? colour.code : colour.name})`;
}
