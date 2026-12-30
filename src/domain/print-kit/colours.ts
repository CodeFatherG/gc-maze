// Print Kit: the colours to print a present in. There are two, one for the box and one for the ribbon and bow (BR-31).
export interface PrintColour {
  /** As said in the middle of a sentence. */
  readonly name: string;
  /** '#RRGGBB' */
  readonly code: string;
}

export interface PresentColours {
  /** The box top, base, twist pin and drawer. */
  readonly box: PrintColour;
  /** The ribbon, the disc and the bow. */
  readonly ribbon: PrintColour;
}

/** The colours that an occasion sets, or that go with a favourite. */
const CODES = {
  red: '#B8322A', orange: '#E8792B', yellow: '#F5CE3E', gold: '#D9A62E', green: '#1F6A46', teal: '#1B8A8F', 'sky blue': '#8CC4E8',
  blue: '#2F5FC4', purple: '#7A4BB0', lilac: '#B79BD6', pink: '#E0457B', 'blush pink': '#F0B4BE', 'kraft brown': '#B98A5A',
  white: '#F4F2EC', silver: '#B4B9C0',
} as const;
export type ColourName = keyof typeof CODES;

const NAMED = Object.fromEntries(
  Object.entries(CODES).map(([name, code]) => [name, Object.freeze({ name, code })]),
) as Record<ColourName, PrintColour>; // Object.fromEntries loses the key names

export const named = (name: ColourName): PrintColour => NAMED[name];

/** A colour the Maker picked ('#rrggbb'), called by its code. */
export function ownColour(code: string): PrintColour {
  const capitals = code.toUpperCase();
  return Object.freeze({ name: `your own colour (${capitals})`, code: capitals });
}

/** Both colours in a few words, such as 'Green and red'. One of the Maker's own goes by its code. */
export function coloursInBrief({ box, ribbon }: PresentColours): string {
  const [first, second] = [box, ribbon].map((colour) => (Object.values(NAMED).includes(colour) ? colour.name : colour.code));
  return `${first.charAt(0).toUpperCase()}${first.slice(1)} and ${second}`;
}

/** Where a colour lies on a wheel made for the eye (OKLCH): how strong it is, and its hue in degrees. */
function onTheWheel(code: string): { chroma: number; hue: number } {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(code.slice(at, at + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459949 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const greenToRed = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const blueToYellow = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { chroma: Math.hypot(greenToRed, blueToYellow), hue: (Math.atan2(blueToYellow, greenToRed) * 180) / Math.PI };
}

/** Weaker than this, a colour is a white, grey or black, and has no opposite. */
const NO_HUE = 0.03;

/** One of each hue, for a ribbon. */
const RIBBON_HUES = (['red', 'orange', 'gold', 'yellow', 'green', 'teal', 'sky blue', 'blue', 'purple', 'pink'] as const)
  .map((name) => ({ colour: named(name), hue: onTheWheel(CODES[name]).hue }));

/**
 * The colour that goes with this one: the named colour nearest to the opposite side of the wheel, or gold for a white, grey
 * or black. The wheel is not the painter's, which has red opposite green and would give Christmas (BR-33).
 */
export function complementOf({ code }: PrintColour): PrintColour {
  const { chroma, hue } = onTheWheel(code);
  if (chroma < NO_HUE) return named('gold');
  /** Degrees from the opposite side, either way round. */
  const off = (other: number) => Math.abs(180 - (Math.abs(hue - other) % 360));
  return RIBBON_HUES.reduce((best, next) => (off(next.hue) < off(best.hue) ? next : best)).colour;
}
