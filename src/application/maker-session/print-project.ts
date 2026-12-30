// Maker Session: makes a print project from the present's own files. It takes too long for the page's main thread, so only the project
// worker runs it (worker/print-project-worker.ts).
import { colourOf, EAR_RADIUS, layOut, LICENCE, licenceLine, outlineOf, plateName, PRINT_SETTINGS } from '../../domain/print-kit/index.ts';
import type { PrintProjectRequest } from '../../domain/maker-session/index.ts';
import { readStl } from '../../infrastructure/maker-session/read-stl.ts';
import { writeThreeMf } from '../../infrastructure/maker-session/three-mf.ts';

const { infill, infillPattern, wallGenerator, avoidCrossingWalls, brim, skirt } = PRINT_SETTINGS;
/** The print notes' settings, by the names both slicers use. */
const CHANGES = {
  sparse_infill_density: `${infill}%`,
  sparse_infill_pattern: infillPattern,
  wall_generator: wallGenerator.toLowerCase(),
  reduce_crossing_wall: avoidCrossingWalls ? '1' : '0',
  // Some presets add a brim or a skirt, and at the edge of the bed the layout leaves room only for the brim ears.
  brim_type: brim ? 'outer_only' : 'no_brim',
  skirt_loops: skirt ? '1' : '0',
};

/** The project for this printer, as the bytes of a .3mf file. Throws when a part can't be read or doesn't fit. */
export function makePrintProject({ seed, printer, colours, parts }: PrintProjectRequest): Uint8Array<ArrayBuffer> {
  const toPlace = parts.map(({ name, colour, ears, stl }) => {
    const triangles = readStl(stl);
    const print = colourOf(colour, colours);
    return { name, triangles, ears, outline: outlineOf(triangles, ears), print, colour: print.code };
  });
  const plates = layOut(toPlace, printer);
  const filaments = [...new Set(plates.map(({ colour }) => colour))];
  return writeThreeMf({
    title: `Gift Card Slide & Seek, seed ${seed}`,
    credit: licenceLine(),
    licence: LICENCE.shortName,
    forOrca: printer.slicer === 'OrcaSlicer',
    bed: printer.bed.size,
    presets: printer.presets,
    changes: CHANGES,
    filaments,
    plates: plates.map(({ colour, parts: on }) => ({
      name: plateName(on.map(({ part }) => part.name), parts.map(({ name }) => name), on[0].part.print),
      filament: filaments.indexOf(colour),
      parts: on.map(({ part, turned, at }) => ({
        name: part.name, triangles: part.triangles, ears: part.ears.map(([x, y]) => [x, y, EAR_RADIUS] as const), turned, at,
      })),
    })),
  });
}
