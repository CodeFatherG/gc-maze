// Maker Session: makes a print project from the present's own files. It takes too long for the page's main thread, so only the project
// worker runs it (worker/print-project-worker.ts).
import { capital, colourOf, layOut, LICENCE, licenceLine, outlineOf, PRINT_SETTINGS } from '../../domain/print-kit/index.ts';
import type { PrintProjectRequest } from '../../domain/maker-session/index.ts';
import { readStl } from '../../infrastructure/maker-session/read-stl.ts';
import { writeThreeMf } from '../../infrastructure/maker-session/three-mf.ts';

const { layerHeight, walls, topLayers, bottomLayers, infill, infillPattern, wallGenerator, supports, brim, avoidCrossingWalls } = PRINT_SETTINGS;
const onOrOff = (on: boolean) => (on ? '1' : '0');
/** The print notes' settings, by the names both slicers use. */
const CHANGES = {
  layer_height: String(layerHeight),
  wall_loops: String(walls),
  wall_generator: wallGenerator.toLowerCase(),
  top_shell_layers: String(topLayers),
  bottom_shell_layers: String(bottomLayers),
  // Or a preset with a least thickness would print more layers than that.
  top_shell_thickness: '0',
  bottom_shell_thickness: '0',
  sparse_infill_density: `${infill}%`,
  sparse_infill_pattern: infillPattern,
  enable_support: onOrOff(supports),
  brim_type: brim ? 'outer_only' : 'no_brim',
  // A preset's skirt goes round the whole plate, so it could leave the bed.
  skirt_loops: '0',
  reduce_crossing_wall: onOrOff(avoidCrossingWalls),
};

/** The project for this printer, as the bytes of a .3mf file. Throws when a part can't be read or doesn't fit. */
export function makePrintProject({ seed, printer, colours, parts }: PrintProjectRequest): Uint8Array<ArrayBuffer> {
  const toPlace = parts.map(({ name, colour, stl }) => {
    const triangles = readStl(stl);
    return { name, triangles, outline: outlineOf(triangles), print: colourOf(colour, colours), colour: colourOf(colour, colours).code };
  });
  const plates = layOut(toPlace, printer.bed);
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
      name: capital(on[0].part.print.name),
      filament: filaments.indexOf(colour),
      parts: on.map(({ part, turned, at }) => ({ name: part.name, triangles: part.triangles, turned, at })),
    })),
  });
}
