// Print Kit: how a name goes on a gift tag (BR-42). As large as fits, up to a limit that looks right, and never so small that it
// wouldn't print. A name that can't go on in full is refused with the reason, so no letter is ever left out.
import { CAPITALS, LETTERS } from './tag-letters.ts';

/** The tags with a panel to put a name on. */
export type EngravableTag = 'under-bow' | 'hanging';

/** A letter and where it starts on its line, in mm from the middle of the panel: x to the right, y up. */
export interface PlacedLetter {
  readonly letter: string;
  readonly at: readonly [x: number, y: number];
}

export interface NameLayout {
  readonly ok: true;
  readonly lines: readonly string[];
  /** The height of a capital, in mm. */
  readonly capitals: number;
  readonly letters: readonly PlacedLetter[];
}

export type NameRefused =
  /** Each character that can't be engraved, once. */
  | { readonly ok: false; readonly why: 'characters'; readonly characters: readonly string[] }
  /** It has more than two lines. */
  | { readonly ok: false; readonly why: 'lines' }
  | { readonly ok: false; readonly why: 'too-long'; readonly fitsUnderBow: boolean };

/** The room inside each tag's border, in mm. */
const PANELS: Readonly<Record<EngravableTag, readonly [width: number, height: number]>> = {
  'under-bow': [21.7, 15.4],
  hanging: [17.9, 15.45],
};
/** mm left free inside the border. */
const MARGIN = 1.2;

// Measured by slicing every letter for a 0.4 mm nozzle (docs/cad-rules.md).
/** mm added all round each letter, as the first layer spreads and narrows what is cut into it. */
export const WIDENED = 0.05;
/** The smallest capitals that print clearly, in mm. */
const SMALLEST = 2.8;
/** mm of tag between two letters. With less the wall there doesn't print, and they run together. */
const BETWEEN_LETTERS = 0.5;
/** mm of tag between a tail of the first line and an accent of the second. */
const BETWEEN_LINES = 0.8;

const GOLDEN = (1 + Math.sqrt(5)) / 2;
/** The largest capitals, as a share of the panel's height. */
const LARGEST = 1 / (GOLDEN * GOLDEN);
/** From the foot of one line to the foot of the next, in capitals. It has the same limit as the capitals of one line. */
const LINES_APART = 1.45;
/** No name this long fits, so it isn't measured. */
const LONGEST = 100;
/** How often the range that the size is in is halved: to under 0.001 mm. */
const HALVINGS = 12;

/** Characters as people see them: a letter with its marks, or an emoji made of several, is one. */
const charactersOf = (text: string): string[] => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)].map(({ segment }) => segment);

/** Pasted text can hold characters that show nothing, which nobody could find to take out. Those inside an emoji stay, as they make it one. */
const withoutInvisible = (text: string): string => charactersOf(text)
  .map((character) => (/\p{Extended_Pictographic}/u.test(character) ? character : character.replace(/\p{Default_Ignorable_Code_Point}/gu, ''))).join('');

/** The name as it is engraved: letters typed in parts made whole, and no spaces, lines or characters that hold nothing. */
export const tidyName = (text: string): string =>
  withoutInvisible(text).normalize('NFC').split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');

type Point = readonly [x: number, y: number];
/** left, bottom, right, top */
type Bounds = readonly [number, number, number, number];

/** A letter in font units. */
interface Shape {
  /** How far on the next letter starts. */
  readonly advance: number;
  readonly rings: ReadonlyArray<readonly Point[]>;
  /** Null for the space. */
  readonly bounds: Bounds | null;
}

const shapes = new Map<string, Shape>();

/** Throws for a character there is no letter for; layOutName refuses those first. */
function shapeOf(letter: string): Shape {
  const known = shapes.get(letter);
  if (known) return known;
  if (!Object.hasOwn(LETTERS, letter)) throw new Error('there is no such letter');
  const [advance, outlines] = LETTERS[letter].split('|');
  const rings = outlines ? outlines.split(';').map((ring) => ring.split(' ').map((point): Point => {
    const [x, y] = point.split(',');
    return [Number(x), Number(y)];
  })) : [];
  const [xs, ys] = [0, 1].map((i) => rings.flat().map((point) => point[i]));
  const bounds: Bounds | null = rings.length > 0 ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : null;
  const shape = { advance: Number(advance), rings, bounds };
  shapes.set(letter, shape);
  return shape;
}

/** The outlines of a letter with capitals this high (mm), without what WIDENED adds. */
export const outlinesOf = (letter: string, capitals: number): Array<Array<[x: number, y: number]>> =>
  shapeOf(letter).rings.map((ring) => ring.map(([x, y]) => [x * capitals / CAPITALS, y * capitals / CAPITALS]));

function toSegment([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const [dx, dy] = [bx - ax, by - ay];
  const along = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  const [ox, oy] = [ax + along * dx - x, ay + along * dy - y];
  return Math.sqrt(ox * ox + oy * oy);
}

const side = ([ax, ay]: Point, [bx, by]: Point, [x, y]: Point): number => (bx - ax) * (y - ay) - (by - ay) * (x - ax);

/** How far apart two letters are, in font units, up to `limit`: `b` starts `dx`, `dy` from where `a` does. */
function apart(a: Shape, b: Shape, dx: number, dy: number, limit: number): number {
  if (!a.bounds || !b.bounds) return limit;
  const gap = (from: Bounds, to: Bounds) => Math.max(to[0] - from[2], from[0] - to[2], to[1] - from[3], from[1] - to[3]);
  if (gap(a.bounds, [b.bounds[0] + dx, b.bounds[1] + dy, b.bounds[2] + dx, b.bounds[3] + dy]) >= limit) return limit;
  let nearest = limit;
  const moved = b.rings.map((ring) => ring.map(([x, y]): Point => [x + dx, y + dy]));
  for (const ring of a.rings) {
    for (let i = 0; i < ring.length; i++) {
      const [p, q] = [ring[i], ring[(i + 1) % ring.length]];
      const [left, right] = p[0] < q[0] ? [p[0], q[0]] : [q[0], p[0]];
      const [low, high] = p[1] < q[1] ? [p[1], q[1]] : [q[1], p[1]];
      for (const other of moved) {
        for (let j = 0; j < other.length; j++) {
          const [r, s] = [other[j], other[(j + 1) % other.length]];
          if ((r[0] - right >= nearest && s[0] - right >= nearest) || (left - r[0] >= nearest && left - s[0] >= nearest) ||
            (r[1] - high >= nearest && s[1] - high >= nearest) || (low - r[1] >= nearest && low - s[1] >= nearest)) continue;
          if (side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0) return 0;
          nearest = Math.min(nearest, toSegment(p, r, s), toSegment(q, r, s), toSegment(r, p, q), toSegment(s, p, q));
        }
      }
    }
  }
  return nearest;
}

/** Font units: closer than this to the room wanted is close enough. */
const NEAR = 0.5;

/** The least distance, from `from` up, at which `room(distance)` is as much as wanted. Moving by what is missing never goes too far. */
function moveClear(from: number, wanted: number, room: (distance: number) => number): number {
  let distance = from;
  for (;;) {
    const missing = wanted - room(distance);
    if (missing <= NEAR) return distance;
    distance += missing;
  }
}

interface Line {
  readonly letters: ReadonlyArray<{ letter: string; shape: Shape; x: number }>;
  readonly bounds: Bounds;
}

/** A line's letters, each as far on as the font puts it, or further where it would run into one before it. */
function setLine(text: string, between: number): Line {
  const letters: Array<{ letter: string; shape: Shape; x: number }> = [];
  let x = 0;
  for (const letter of text) {
    const shape = shapeOf(letter);
    // A small letter, such as a full stop, can be under the one before it, so look back past that one too.
    const before = letters.filter((l) => l.shape.bounds).slice(-2);
    x = moveClear(x, between, (at) => Math.min(between, ...before.map((l) => apart(l.shape, shape, at - l.x, 0, between))));
    letters.push({ letter, shape, x });
    x += shape.advance;
  }
  const inked = letters.flatMap(({ shape: { bounds }, x: at }) => (bounds ? [[bounds[0] + at, bounds[1], bounds[2] + at, bounds[3]]] : []));
  return {
    letters,
    bounds: [Math.min(...inked.map((b) => b[0])), Math.min(...inked.map((b) => b[1])), Math.max(...inked.map((b) => b[2])), Math.max(...inked.map((b) => b[3]))],
  };
}

/** Where every letter goes with capitals this high, or null when they don't fit the panel. */
function place(lines: readonly string[], capitals: number, [width, height]: readonly [number, number]): PlacedLetter[] | null {
  const unit = capitals / CAPITALS; // mm
  const [roomAcross, roomUp] = [width - 2 * MARGIN, height - 2 * MARGIN];
  const set = lines.map((line) => setLine(line, (BETWEEN_LETTERS + 2 * WIDENED) / unit));
  if (set.some(({ bounds: [left, , right] }) => (right - left) * unit + 2 * WIDENED > roomAcross)) return null;

  /** Where each line starts so that its ink is in the middle. */
  const starts = set.map(({ bounds: [left, , right] }) => -(left + right) / 2);
  const [first, second] = set;
  let down = 0;
  if (second) {
    const between = (BETWEEN_LINES + 2 * WIDENED) / unit;
    down = moveClear(LINES_APART * CAPITALS, between, (by) => {
      let room = between;
      for (const a of first.letters) {
        for (const b of second.letters) room = Math.min(room, apart(a.shape, b.shape, b.x + starts[1] - a.x - starts[0], -by, room));
      }
      return room;
    });
  }
  const top = Math.max(first.bounds[3], second ? second.bounds[3] - down : -Infinity);
  const bottom = Math.min(first.bounds[1], second ? second.bounds[1] - down : Infinity);
  if ((top - bottom) * unit + 2 * WIDENED > roomUp) return null;

  // The capitals are in the middle, moved only as far as an accent or a tail needs.
  let foot = (down - CAPITALS) / 2;
  const edge = (roomUp / 2 - WIDENED) / unit;
  foot -= Math.max(0, foot + top - edge);
  foot += Math.max(0, -edge - (foot + bottom));
  return set.flatMap(({ letters }, i) => letters.filter(({ shape }) => shape.bounds).map(({ letter, x }): PlacedLetter =>
    ({ letter, at: [(x + starts[i]) * unit, (foot - i * down) * unit] })));
}

/** These lines as large as they fit, or null when that would be too small to print. */
function largest(lines: readonly string[], tag: EngravableTag): NameLayout | null {
  const panel = PANELS[tag];
  let high = panel[1] * LARGEST / (lines.length > 1 ? LINES_APART : 1);
  const layout = (capitals: number): NameLayout | null => {
    const letters = place(lines, capitals, panel);
    return letters && { ok: true, lines, capitals, letters };
  };
  const whole = layout(high);
  if (whole) return whole;
  let low = SMALLEST;
  let best = layout(low);
  for (let i = 0; best && i < HALVINGS; i++) {
    const middle = (low + high) / 2;
    const fits = layout(middle);
    if (fits) [low, best] = [middle, fits];
    else high = middle;
  }
  return best;
}

/** As the Maker broke it, or on one line, or split at a space where that makes it larger. */
function bestLayout(lines: readonly string[], tag: EngravableTag): NameLayout | null {
  if (lines.join('').length > LONGEST) return null;
  let best = largest(lines, tag);
  if (lines.length > 1) return best;
  const words = lines[0].split(' ');
  for (let i = 1; i < words.length; i++) {
    const split = largest([words.slice(0, i).join(' '), words.slice(i).join(' ')], tag);
    if (split && split.capitals > (best?.capitals ?? 0)) best = split;
  }
  return best;
}

/** Where a tidied name (tidyName) goes on this tag, or why it can't. It must have something in it. */
export function layOutName(name: string, tag: EngravableTag): NameLayout | NameRefused {
  const characters = [...new Set(charactersOf(name))].filter((character) => character !== '\n' && !Object.hasOwn(LETTERS, character));
  if (characters.length > 0) return { ok: false, why: 'characters', characters };
  const lines = name.split('\n');
  if (lines.length > 2) return { ok: false, why: 'lines' };
  return bestLayout(lines, tag) ?? { ok: false, why: 'too-long', fitsUnderBow: tag !== 'under-bow' && bestLayout(lines, 'under-bow') !== null };
}
