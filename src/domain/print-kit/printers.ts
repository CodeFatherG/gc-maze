// Print Kit: the printers a print project can be made for, and how the Maker finds theirs (BR-34).
import { PRINTER_ROWS, type PrinterRow } from './printer-list.ts';

export type Slicer = 'Bambu Studio' | 'OrcaSlicer';

/** Where a printer can print, in mm. */
export interface PrinterBed {
  /** Where the front left corner is for the printer. */
  readonly corner: readonly [x: number, y: number];
  readonly size: readonly [width: number, depth: number];
  /** Rectangles on the bed where it can't print, measured from the front left corner. */
  readonly keepOut: ReadonlyArray<readonly [x0: number, y0: number, x1: number, y1: number]>;
}

/**
 * Whether a part may lie in another's hollow, such as a bow in a corner of the ribbon. It can save a plate, but OrcaSlicer fills
 * hollows in when it checks the space between parts, so it warns that they may collide.
 */
const FILL_HOLLOWS: Readonly<Record<Slicer, boolean>> = { 'Bambu Studio': true, OrcaSlicer: false };

export interface Printer {
  readonly name: string;
  readonly brand: string;
  readonly slicer: Slicer;
  readonly fillHollows: boolean;
  readonly bed: PrinterBed;
  /** The slicer's own presets, by name. */
  readonly presets: { readonly printer: string; readonly print: string; readonly filament: string };
}

function printerFrom(brand: string, [model, width, depth, print, filament, unlike = {}]: PrinterRow): Printer {
  const name = `${brand} ${model}`;
  const slicer = brand === 'Bambu Lab' ? 'Bambu Studio' : 'OrcaSlicer';
  return {
    name,
    brand,
    slicer,
    fillHollows: FILL_HOLLOWS[slicer],
    bed: { corner: unlike.corner ?? [0, 0], size: [width, depth], keepOut: unlike.keepOut ?? [] },
    presets: { printer: unlike.preset ?? `${name} 0.4 nozzle`, print, filament },
  };
}

/** By brand, then by name. */
export const PRINTERS: readonly Printer[] =
  Object.entries<readonly PrinterRow[]>(PRINTER_ROWS).flatMap(([brand, rows]) => rows.map((row) => printerFrom(brand, row)));

const plain = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]/g, '');

/** The printers whose name holds every word typed, in any order. Capitals, spaces and hyphens don't matter. */
export function findPrinters(typed: string): readonly Printer[] {
  const words = typed.split(/[^a-z0-9]+/i).map(plain);
  return PRINTERS.filter(({ name }) => words.every((word) => plain(name).includes(word)));
}
