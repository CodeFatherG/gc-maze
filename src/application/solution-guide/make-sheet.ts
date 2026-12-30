// Solution Guide: Make Solution Sheet. Lays out the sheet for a released drawer's maze, paints it and names it, then
// publishes Solution Sheet Ready for Maker Session.
import { sheetFileName, sheetLayout, type EngravedLabel, type Gift, type MazeForSheet, type SheetLayout, type SolutionSheetReady } from '../../domain/solution-guide/index.ts';
import { sheetPng } from '../../infrastructure/solution-guide/index.ts';

/** Turns a sheet layout into PNG bytes. The canvas painter by default; Node has no canvas, so tests give their own. */
export type SheetPainter = (layout: SheetLayout) => Promise<Uint8Array<ArrayBuffer>>;

/** The sheet for a gift card, or for cash. Both have the same name. */
export async function makeSolutionSheet(
  maze: MazeForSheet, label: EngravedLabel, licence: string, paint: SheetPainter = sheetPng, gift: Gift = 'card',
): Promise<SolutionSheetReady> {
  const png = await paint(sheetLayout(maze, label, licence, gift));
  return { seed: maze.seed, fileName: sheetFileName(maze.seed, maze.mazeKind), png };
}
