// Maker Session: writes a print project as a 3MF that Bambu Studio and OrcaSlicer open as their own. There is no written standard for
// their part of it, so this follows how they read one: what isn't listed as changed comes from the presets named.
import { zipFiles } from './zip.ts';

export interface SlicerProject {
  title: string;
  credit: string;
  licence: string;
  forOrca: boolean;
  bed: readonly [width: number, depth: number];
  presets: { readonly printer: string; readonly print: string; readonly filament: string };
  /** The print settings that differ from the preset, by the slicers' own names. */
  changes: Readonly<Record<string, string>>;
  /** Colour codes. */
  filaments: readonly string[];
  plates: ReadonlyArray<{
    name: string;
    /** Which of the filaments, from 0. */
    filament: number;
    parts: ReadonlyArray<{
      name: string;
      triangles: Float32Array;
      /** Brim ears, from the middle of the part as its file lies. */
      ears: ReadonlyArray<readonly [x: number, y: number, radius: number]>;
      turned: boolean;
      at: readonly [x: number, y: number];
    }>;
  }>;
}

/**
 * The versions the file says it was written by. A slicer older than the file warns the Maker, and Bambu Studio changes files from before 2.0;
 * OrcaSlicer has marked its own files since 2.3.2.
 */
const BAMBU_VERSION = '02.00.00.00';
const ORCA_VERSION = '2.3.2';
/** Ears placed by hand are "Painted" in both slicers, but each saves its own word for it. OrcaSlicer's brim_ears picks its own places. */
const paintedEars = (forOrca: boolean) => ({ brim_type: forOrca ? 'painted' : 'brim_ears', brim_width: 0 });
/** OrcaSlicer ignores the ears in a file of any later version. */
const EARS_VERSION = 'brim_points_format_version=0';
/** mm below the underside. A slicer leaves out an ear that is above the bed, even by a rounding error. */
const EAR_SUNK = 0.0001;
/** From one plate to the next, in mm. Slicers set plates out in rows, a fifth of a bed apart, and count the bed in whole mm. */
const plateStep = (bed: number): number => Math.trunc(bed) * 1.2;

const XML = '<?xml version="1.0" encoding="UTF-8"?>\n';
const escaped = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Fine enough to give a 32-bit coordinate back to well under a micron. */
const mm = (value: number): string => String(+value.toFixed(5));
const metadata = (values: Readonly<Record<string, string | number>>): string =>
  Object.entries(values).map(([key, value]) => `<metadata key="${key}" value="${escaped(String(value))}"/>`).join('');

/**
 * A part as a mesh whose triangles share corners, with its middle at height 0 as the slicers keep it; that middle's height; and the
 * height of its underside from there.
 */
function mesh(triangles: Float32Array): { xml: string; middle: number; underside: number } {
  let [low, high] = [Infinity, -Infinity];
  for (let i = 2; i < triangles.length; i += 3) [low, high] = [Math.min(low, triangles[i]), Math.max(high, triangles[i])];
  const middle = (low + high) / 2;
  const known = new Map<string, number>();
  const vertices: string[] = [];
  const corner = (i: number): number => {
    const [x, y, z] = [triangles[i], triangles[i + 1], triangles[i + 2]];
    const key = `${x},${y},${z}`;
    let id = known.get(key);
    if (id === undefined) {
      id = known.size;
      known.set(key, id);
      vertices.push(`<vertex x="${mm(x)}" y="${mm(y)}" z="${mm(z - middle)}"/>`);
    }
    return id;
  };
  const faces: string[] = [];
  for (let i = 0; i < triangles.length; i += 9) {
    faces.push(`<triangle v1="${corner(i)}" v2="${corner(i + 3)}" v3="${corner(i + 6)}"/>`);
  }
  return { xml: `<mesh><vertices>${vertices.join('')}</vertices><triangles>${faces.join('')}</triangles></mesh>`, middle, underside: low - middle };
}

function settings({ presets, changes, filaments, forOrca }: SlicerProject): string {
  const each = (value: string) => filaments.map(() => value);
  return JSON.stringify({
    from: 'project',
    name: 'project_settings',
    version: forOrca ? ORCA_VERSION : BAMBU_VERSION,
    printer_settings_id: presets.printer,
    print_settings_id: presets.print,
    filament_settings_id: each(presets.filament),
    print_compatible_printers: [presets.printer],
    filament_colour: filaments,
    filament_type: each('PLA'),
    filament_diameter: each('1.75'),
    filament_self_index: filaments.map((_, i) => String(i + 1)),
    filament_extruder_variant: each('Direct Drive Standard'),
    ...changes,
    // What was changed in the print preset, in each filament's and in the printer's.
    different_settings_to_system: [Object.keys(changes).join(';'), ...each(''), ''],
  }, null, 1);
}

/** The project as the bytes of a .3mf file. */
export function writeThreeMf(project: SlicerProject): Uint8Array<ArrayBuffer> {
  const { title, credit, licence, forOrca, bed, plates } = project;
  const columns = Math.ceil(Math.sqrt(plates.length));
  const objects: string[] = [];
  const items: string[] = [];
  const partSettings: string[] = [];
  const earLines: string[] = [];
  let lastId = 0;
  const plateSettings = plates.map((plate, n) => {
    const [right, back] = [(n % columns) * plateStep(bed[0]), -Math.floor(n / columns) * plateStep(bed[1])];
    const instances = plate.parts.map(({ name, triangles, ears, turned, at }) => {
      const [meshId, id] = [++lastId, ++lastId];
      const { xml, middle, underside } = mesh(triangles);
      objects.push(`<object id="${meshId}" type="model">${xml}</object>`,
        `<object id="${id}" type="model"><components><component objectid="${meshId}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/></components></object>`);
      items.push(`<item objectid="${id}" transform="${turned ? '0 1 0 -1 0 0' : '1 0 0 0 1 0'} 0 0 1 ${mm(right + at[0])} ${mm(back + at[1])} ${mm(middle)}" printable="1"/>`);
      partSettings.push(`<object id="${id}">${metadata({ name, extruder: plate.filament + 1, ...(ears.length ? paintedEars(forOrca) : {}) })}` +
        `<part id="${meshId}" subtype="normal_part">${metadata({ name, matrix: '1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1' })}</part></object>`);
      // Ears go by the part's place in the file, from 1, not by its id.
      if (ears.length) {
        const points = ears.map(([x, y, radius]) => [x, y, underside - EAR_SUNK, radius].map(mm).join(' '));
        earLines.push(`object_id=${items.length}|${points.join(' ')}`);
      }
      return `<model_instance>${metadata({ object_id: id, instance_id: 0, identify_id: 100 + id })}</model_instance>`;
    });
    return `<plate>${metadata({ plater_id: n + 1, plater_name: plate.name, locked: 'false', filament_map_mode: 'Auto For Flush' })}${instances.join('')}</plate>`;
  });
  const about = {
    Application: `BambuStudio-${BAMBU_VERSION}`,
    ...(forOrca ? { OrcaSlicer: ORCA_VERSION } : {}),
    'BambuStudio:3mfVersion': '1',
    Title: title,
    Designer: credit,
    Copyright: credit,
    License: licence,
  };
  const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) });
  return zipFiles([
    file('[Content_Types].xml', `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
    file('_rels/.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      '<Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
    file('3D/3dmodel.model', `${XML}<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" ` +
      `xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">\n` +
      `${Object.entries(about).map(([name, value]) => `<metadata name="${name}">${escaped(value)}</metadata>`).join('\n')}\n` +
      `<resources>${objects.join('\n')}</resources>\n<build>${items.join('\n')}</build></model>`),
    file('Metadata/project_settings.config', settings(project)),
    file('Metadata/model_settings.config', `${XML}<config>${partSettings.join('\n')}\n${plateSettings.join('\n')}</config>`),
    ...(earLines.length ? [file('Metadata/brim_ear_points.txt', `${[EARS_VERSION, ...earLines].join('\n')}\n`)] : []),
  ]);
}
