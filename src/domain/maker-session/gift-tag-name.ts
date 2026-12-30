// Maker Session: what the Maker is told about the name on the gift tag (BR-42).
import { PARTS_DIR, tagById, type EngravableTag, type NameRefused, type Tag, type TagFace } from '../print-kit/index.ts';

/** What the worker engraves a tag from. */
export interface TagNameRequest {
  readonly tag: EngravableTag;
  /** As the Maker typed it. */
  readonly text: string;
  /** The file of the blank tag. */
  readonly blank: Uint8Array;
}

/** The tag with its name: the file to print and a picture of its face. */
export interface NamedTag {
  readonly ok: true;
  readonly stl: Uint8Array<ArrayBuffer>;
  readonly face: TagFace;
}

/** What engraving comes to: the tag, or why the name can't go on it. */
export type Engraved = NamedTag | NameRefused;

/** The address of a blank tag's file. */
export const blankTagFile = (tag: EngravableTag): string => PARTS_DIR + tagById(tag)!.parts.at(-1)!.file; // in the catalogue, and after its strap

export const NAME_LABEL = 'Name on the tag (optional)';
export const NAME_HINT = 'Up to two lines. Press Enter to start the second. The name stays on your device.';
export const ENGRAVING = 'Engraving the name…';
export const NAME_NOT_ENGRAVED = "The name couldn't be engraved. Check your connection and try again.";
/** Under a download that was waiting for the name. */
export const NAME_STOPPED_DOWNLOAD = "The name couldn't be engraved, so nothing was downloaded. Check it under Gift tag.";
/** Above the downloads that can't be pressed: because the name has to change, or because engraving it has to be tried again. */
export const HELD_FOR_NAME = "Your gift tag's name can't be engraved, so the files that hold the tag wait. Change or clear the name under Gift tag.";
export const HELD_FOR_ENGRAVING = "Your gift tag's name isn't engraved yet, so the files that hold the tag wait. Try again under Gift tag.";

const oneLine = (name: string): string => name.replaceAll('\n', ' ');

export const nameEngraved = (name: string): string => `“${oneLine(name)}” is engraved on the tag.`;
export const pictureOfTag = (name: string): string => `Your tag with “${oneLine(name)}” on it`;

/** The tag in a closed heading, with the name on it: `engraved` is null when that can't be engraved, and empty for a blank tag. */
export function tagInBrief({ id, name }: Tag, engraved: string | null): string {
  if (id === 'none' || engraved === '') return name;
  return engraved === null ? `${name}, name not engraved` : `${name}, "${oneLine(engraved)}"`;
}

/** How many characters a message names before it stops at "and others". */
const NAMED = 3;

function charactersInWords(characters: readonly string[]): string {
  if (characters.length > NAMED) return `${characters.slice(0, NAMED).join(', ')} and others`;
  const [last, ...before] = [...characters].reverse();
  return before.length > 0 ? `${before.reverse().join(', ')} or ${last}` : last;
}

/** Why this name (tidied) can't be engraved, and what to do about it. */
export function whyRefused(refused: NameRefused, name: string): string {
  switch (refused.why) {
    case 'characters': return `We can't engrave ${charactersInWords(refused.characters)}. Use letters, numbers and simple punctuation.`;
    case 'lines': return 'The tag has room for two lines. Take one out.';
    case 'too-long': {
      if (refused.fitsUnderBow) {
        return 'This name is too long to print clearly on the hanging tag. Shorten it, or pick the tag under the bow, where it fits.';
      }
      const oneWord = !/\s/.test(name);
      return `This name is too long to print clearly on this tag. Shorten it${oneWord ? ', or press Enter to split it over two lines' : ''}.`;
    }
  }
}
