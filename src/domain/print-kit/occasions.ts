// Print Kit: the occasions a present can be for. Each sets both print colours, and the Maker can then change either (BR-32).
import { complementOf, named, type ColourName, type PresentColours, type PrintColour } from './colours.ts';

export type OccasionId =
  | 'christmas' | 'birthday' | 'wedding' | 'new-baby' | 'valentines-day' | 'easter' | 'lunar-new-year' | 'thank-you';

export interface Occasion {
  readonly id: OccasionId;
  readonly name: string;
  /** Null for a birthday, whose colours come from a favourite colour (BR-33). */
  readonly colours: PresentColours | null;
}

const colours = (box: ColourName, ribbon: ColourName): PresentColours => Object.freeze({ box: named(box), ribbon: named(ribbon) });
const occasion = (id: OccasionId, name: string, its: PresentColours | null): Occasion => Object.freeze({ id, name, colours: its });

export const OCCASIONS: readonly Occasion[] = Object.freeze([
  occasion('christmas', 'Christmas', colours('green', 'red')),
  occasion('birthday', 'Birthday', null),
  occasion('wedding', 'Wedding', colours('white', 'silver')),
  occasion('new-baby', 'New baby', colours('sky blue', 'white')),
  occasion('valentines-day', "Valentine's Day", colours('red', 'blush pink')),
  occasion('easter', 'Easter', colours('lilac', 'yellow')),
  occasion('lunar-new-year', 'Lunar New Year', colours('red', 'gold')),
  occasion('thank-you', 'Thank you', colours('kraft brown', 'teal')),
]);

/** What the Maker has chosen so far. */
export interface ColourChoice {
  readonly occasion: OccasionId;
  /** For a birthday; kept while another occasion is chosen. */
  readonly favourite: PrintColour;
  readonly colours: PresentColours;
}

export const FIRST_CHOICE: ColourChoice = Object.freeze({
  occasion: 'christmas', favourite: named('blue'), colours: colours('green', 'red'),
});

/** A favourite colour for the box, and the colour that goes with it for the ribbon and bow. */
const birthdayColours = (favourite: PrintColour): PresentColours => ({ box: favourite, ribbon: complementOf(favourite) });

/** The colours an occasion starts with, given the favourite colour. */
export const coloursFor = (of: Occasion, favourite: PrintColour): PresentColours => of.colours ?? birthdayColours(favourite);

/** Another occasion, which sets both colours. */
export function chooseOccasion(choice: ColourChoice, id: OccasionId): ColourChoice {
  const chosen = OCCASIONS.find((of) => of.id === id)!; // every id is in the list
  return { ...choice, occasion: id, colours: coloursFor(chosen, choice.favourite) };
}

/** Another favourite colour for a birthday, which sets both colours. */
export const chooseFavourite = (choice: ColourChoice, favourite: PrintColour): ColourChoice =>
  ({ ...choice, favourite, colours: birthdayColours(favourite) });

/** Another colour for the box, or for the ribbon and bow. The other one and the occasion stay. */
export const chooseColour = (choice: ColourChoice, of: keyof PresentColours, colour: PrintColour): ColourChoice =>
  ({ ...choice, colours: { ...choice.colours, [of]: colour } });
