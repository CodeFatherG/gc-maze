// Maker Session: the full download. The box parts with the chosen base, and the chosen bow, are fetched from the site
// and go into one zip with the run's drawer and sheet, the print notes for them and the licence, named after the
// kind of maze and the seed used. A part that doesn't load means no zip at all (BR-25).
import { bundleFileName, partFiles, PRINT_NOTES_FILE } from '../../domain/maker-session/index.ts';
import { LICENCE_FILE, licenceText, PARTS_DIR, printNotesText, type Base, type Bow, type PresentColours } from '../../domain/print-kit/index.ts';
import { zipFiles, type ZipEntry } from '../../infrastructure/maker-session/index.ts';

export interface GiftBoxRequest {
  seed: number;
  bow: Bow;
  /** The base for the maze's own kind: it also names the zip. */
  base: Base;
  /** What the print notes say to print it in. */
  colours: PresentColours;
  /** The latest released drawer and sheet. */
  own: readonly ZipEntry[];
  /** Fetches one of the site's files by address; throws when it can't. */
  fetchFile: (url: string, signal: AbortSignal) => Promise<Uint8Array>;
  signal: AbortSignal;
}

/** The zip to save, named after the kind of maze and the seed; rejects when any part fails to load. */
export async function assembleGiftBox({ seed, bow, base, colours, own, fetchFile, signal }: GiftBoxRequest): Promise<{ name: string; bytes: Uint8Array<ArrayBuffer> }> {
  const text = (name: string, value: string): ZipEntry => ({ name, bytes: new TextEncoder().encode(value) });
  const parts = await Promise.all(partFiles(bow, base).map(async (name) => ({ name, bytes: await fetchFile(PARTS_DIR + name, signal) })));
  return { name: bundleFileName(seed, base.boxKind), bytes: zipFiles([
    ...own, ...parts, text(PRINT_NOTES_FILE, printNotesText(bow, base, colours)), text(LICENCE_FILE, licenceText()),
  ]) };
}
