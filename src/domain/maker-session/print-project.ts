// Maker Session: the print project, one file that opens in the Maker's slicer with the plates and settings ready (BR-34 to BR-37).
import type { MazeKind } from '../maze-design/index.ts';
import type { EarCentre, PartColour, PresentColours, Printer } from '../print-kit/index.ts';

/** What to make a project from. */
export interface PrintProjectRequest {
  readonly seed: number;
  readonly printer: Printer;
  readonly colours: PresentColours;
  /** Every part to print, once each, with its file. */
  readonly parts: ReadonlyArray<{
    readonly name: string; readonly colour: PartColour; readonly ears: readonly EarCentre[]; readonly stl: Uint8Array;
  }>;
}

/** Named for the maze and the printer (BR-18). */
export const projectFileName = (seed: number, mazeKind: MazeKind, { name }: Printer): string =>
  `Print_project_${mazeKind}_seed${seed}_${name.replace(/[^A-Za-z0-9-]+/g, '_').replace(/_$/, '')}.3mf`;

// Picking a printer.
export const PRINTER_LABEL = 'Your printer (optional)';
export const PRINTER_HINT = 'Adds a print project with the plates and settings ready.';
export const PRINTER_NOT_LISTED = "Your printer isn't in our list. Leave this empty and use the separate files in the download.";
export const PROJECT_NOT_MADE =
  "Your print project couldn't be made, so nothing was downloaded. Try again, or clear your printer to get the other files.";
/** The same, for a project asked for alone. */
export const PROJECT_ALONE_NOT_MADE =
  "Your print project couldn't be made, so nothing was downloaded. Try again, or use the separate files.";

/** What the page says about the printer picked. OrcaSlicer knows only the printers its owner has set up. */
export const printerHint = (printer: Printer | null): string =>
  printer?.slicer === 'OrcaSlicer' ? `${PRINTER_HINT} Set your printer up in OrcaSlicer before you open it.` : PRINTER_HINT;
