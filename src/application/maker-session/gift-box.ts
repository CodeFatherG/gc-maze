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

/** A file made here, ready to save or to go into the zip. */
interface MadeEntry {
  name: string;
  bytes: Uint8Array<ArrayBuffer>;
}

const textFile = (name: string, value: string): MadeEntry => ({ name, bytes: new TextEncoder().encode(value) });

/** The bytes of a tag with a name. It is made before the files are put together, so the site is never asked for it. */
function engravedTag({ parts }: Tag): MadeEntry | null {
  const named = parts.find(({ made }) => made !== 'served');
  if (!named) return null;
  if (!(named.made instanceof Uint8Array)) throw new Error('the gift tag has not been engraved');
  return { name: named.file, bytes: named.made };
}

function fetchParts({ bow, base, tag, extras, fetchFile, signal }: GiftBoxRequest): Promise<ZipEntry[]> {
  const engraved = engravedTag(tag);
  return Promise.all(partFiles(bow, base, tag, extras).map(async (name) => (
    name === engraved?.name ? engraved : { name, bytes: await fetchFile(PARTS_DIR + name, signal) })));
}

const projectName = ({ seed, base }: GiftBoxRequest, printer: Printer): string => projectFileName(seed, base.boxKind, printer);

async function projectFile(
  request: GiftBoxRequest, { printer, make }: NonNullable<GiftBoxRequest['project']>, parts: readonly ZipEntry[],
): Promise<MadeEntry> {
  const { seed, bow, base, tag, extras = [], colours, own, signal } = request;
  const toPrint = partsToPrint(bow, base, tag, extras, [...own, ...parts]);
  const bytes = await makeProject(make, { seed, printer, colours, parts: toPrint }, signal);
  return { name: projectName(request, printer), bytes: new Uint8Array(bytes) };
}

function notesFile(request: GiftBoxRequest): MadeEntry {
  const { bow, base, tag, extras, colours, project } = request;
  const inNotes = project && { file: projectName(request, project.printer), printer: project.printer };
  return textFile(PRINT_NOTES_FILE, printNotesText(bow, base, tag, colours, inNotes, extras));
}

const licenceFile = (): MadeEntry => textFile(LICENCE_FILE, licenceText());

/**
 * One file on its own, the same as in the zip. A project needs a printer in the request; it rejects as the zip does. 'tag' is the gift
 * tag with its name, which must be engraved by now. The notes and the licence need no other file.
 */
export async function assembleFile(which: 'project' | 'tag' | 'notes' | 'licence', request: GiftBoxRequest): Promise<MadeEntry> {
  switch (which) {
    case 'project':
      if (!request.project) throw new Error('a print project needs a printer');
      return projectFile(request, request.project, await fetchParts(request));
    case 'tag': {
      const engraved = engravedTag(request.tag);
      if (!engraved) throw new Error('a blank gift tag is one of the site\'s own files');
      return engraved;
    }
    case 'notes': return notesFile(request);
    case 'licence': return licenceFile();
  }
}

/** The zip to save, named after the kind of maze and the seed; rejects when any part fails to load, or with ProjectNotMade. */
export async function assembleGiftBox(request: GiftBoxRequest): Promise<MadeEntry> {
  const { seed, base, own, project } = request;
  const parts = await fetchParts(request);
  const made = project ? [await projectFile(request, project, parts)] : [];
  return { name: bundleFileName(seed, base.boxKind), bytes: zipFiles([...made, ...own, ...parts, notesFile(request), licenceFile()]) };
}
