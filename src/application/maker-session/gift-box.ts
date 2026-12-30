// Maker Session: the full download. The box parts with the chosen base, the chosen tag or the disc, the chosen bow and any extras are
// fetched from the site and go into one zip with the run's drawer and sheet, the print notes for them and the licence, named after
// the kind of maze and the seed used. For a printer it also holds a print project of the same parts. A part that doesn't load, or a
// project that can't be made, means no zip at all (BR-25).
import { bundleFileName, partFiles, PRINT_NOTES_FILE, projectFileName, type PrintProjectRequest } from '../../domain/maker-session/index.ts';
import {
  boxParts, DRAWER, LICENCE_FILE, licenceText, PARTS_DIR, printNotesText, type Base, type Bow, type Extra, type PresentColours, type Printer, type Tag,
} from '../../domain/print-kit/index.ts';
import { zipFiles, type ZipEntry } from '../../infrastructure/maker-session/index.ts';

export interface GiftBoxRequest {
  seed: number;
  bow: Bow;
  /** The base for the maze's own kind: it also names the zip. */
  base: Base;
  tag: Tag;
  /** None if left out. */
  extras?: readonly Extra[];
  /** What the print notes say to print it in. */
  colours: PresentColours;
  /** The latest released drawer and sheet. */
  own: readonly ZipEntry[];
  /** Fetches one of the site's files by address; throws when it can't. */
  fetchFile: (url: string, signal: AbortSignal) => Promise<Uint8Array>;
  signal: AbortSignal;
  /** The printer to make a print project for, and what makes it; none if left out. */
  project?: { printer: Printer; make: (request: PrintProjectRequest, signal: AbortSignal) => Promise<Uint8Array> };
}

/** Every part loaded, but the print project couldn't be made from them. */
export class ProjectNotMade extends Error {}

type MakeProject = NonNullable<GiftBoxRequest['project']>['make'];

async function makeProject(make: MakeProject, request: PrintProjectRequest, signal: AbortSignal): Promise<Uint8Array> {
  try {
    return await make(request, signal);
  } catch (cause) {
    throw new ProjectNotMade('the print project was not made', { cause });
  }
}

/** Every part of the present, named as in the print notes. The drawer is the one part that isn't in the catalogue. */
function partsToPrint(bow: Bow, base: Base, tag: Tag, extras: readonly Extra[], files: readonly ZipEntry[]): PrintProjectRequest['parts'] {
  const catalogue = [
    ...boxParts(base, tag), ...bow.files.map(({ what, colour, file }) => ({ name: what, colour, file, ears: [] })), ...extras.map(({ part }) => part),
  ];
  return files.filter(({ name }) => name.endsWith('.stl')).map(({ name: file, bytes }) => {
    const { name, colour, ears } = catalogue.find((part) => part.file === file) ?? DRAWER;
    return { name, colour, ears, stl: bytes };
  });
}

/** The zip to save, named after the kind of maze and the seed; rejects when any part fails to load, or with ProjectNotMade. */
export async function assembleGiftBox(
  { seed, bow, base, tag, extras = [], colours, own, fetchFile, signal, project }: GiftBoxRequest,
): Promise<{ name: string; bytes: Uint8Array<ArrayBuffer> }> {
  const text = (name: string, value: string): ZipEntry => ({ name, bytes: new TextEncoder().encode(value) });
  const parts = await Promise.all(partFiles(bow, base, tag, extras).map(async (name) => ({ name, bytes: await fetchFile(PARTS_DIR + name, signal) })));
  const made = project && {
    name: projectFileName(seed, base.boxKind, project.printer),
    bytes: await makeProject(project.make, { seed, printer: project.printer, colours, parts: partsToPrint(bow, base, tag, extras, [...own, ...parts]) }, signal),
  };
  const notes = printNotesText(bow, base, tag, colours, project && made && { file: made.name, printer: project.printer }, extras);
  return { name: bundleFileName(seed, base.boxKind), bytes: zipFiles([
    ...(made ? [made] : []), ...own, ...parts, text(PRINT_NOTES_FILE, notes), text(LICENCE_FILE, licenceText()),
  ]) };
}
