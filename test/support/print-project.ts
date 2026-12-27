// Reads a print project (3MF) the way a slicer does, and measures how its parts lie. It uses none of the site's code, so it
// can't share a mistake with it.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { CrossSection } from 'manifold-3d';
import { manifold, readBinaryStl, readZip, stlToManifold } from './stl-check.ts';

/** A part on a plate. */
export interface ProjectPart {
  name: string;
  /** Which of the project's filaments it prints in, from 0. */
  filament: number;
  /** Settings of its own, besides its name and filament. */
  settings: Record<string, string>;
  /** 9 coordinates per triangle, as it lies on the printer's bed. */
  triangles: Float64Array;
  /** Every edge joins exactly two triangles, through corners they share. */
  closed: boolean;
}

export interface PrintProjectFile {
  files: string[];
  /** What the file says about itself: title, credit and so on. */
  about: Record<string, string>;
  settings: Record<string, string | string[]>;
  plates: Array<{ name: string; parts: ProjectPart[] }>;
}

const MODEL = '3D/3dmodel.model';
const PLATES = 'Metadata/model_settings.config';
const SETTINGS = 'Metadata/project_settings.config';

const text = (xml: string) =>
  xml.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const attributes = (tag: string): Record<string, string> =>
  Object.fromEntries([...tag.matchAll(/([\w:]+)="([^"]*)"/g)].map(([, name, value]) => [name, text(value)]));
/** Every element of this name, as its attributes and what is inside it. Good enough for elements that never hold their own kind. */
function elements(xml: string, name: string): Array<{ is: Record<string, string>; inside: string }> {
  const found = xml.matchAll(new RegExp(`<${name}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${name}>)`, 'g'));
  return [...found].map(([, tag, inside = '']) => ({ is: attributes(tag), inside }));
}
/** The key and value of the <metadata> elements directly in this one, outside any `nested` element. */
const metadata = (xml: string, nested: string): Record<string, string> =>
  Object.fromEntries(elements(xml.replace(new RegExp(`<${nested}\\b[\\s\\S]*</${nested}>`), ''), 'metadata').map(({ is }) => [is.key, is.value]));

type Move = readonly number[];
const moveOf = (transform: string | undefined): Move => (transform ?? '1 0 0 0 1 0 0 0 1 0 0 0').split(' ').map(Number);
const moved = (m: Move, [x, y, z]: readonly number[]): number[] =>
  [0, 1, 2].map((i) => x * m[i] + y * m[3 + i] + z * m[6 + i] + m[9 + i]);

/** Read a project for a printer with a bed of this size (mm). Throws when it isn't sound. */
export function readPrintProject(bytes: Uint8Array, [width, depth]: readonly [number, number]): PrintProjectFile {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'print-project-'));
  let zip: ReturnType<typeof readZip>;
  try {
    const file = path.join(folder, 'project.3mf');
    fs.writeFileSync(file, bytes);
    zip = readZip(file);
    // Python's own XML parser, to be sure each part of the file is well formed.
    execFileSync('python3', ['-I', '-c', [
      'import sys, zipfile, xml.etree.ElementTree as E',
      'z = zipfile.ZipFile(sys.argv[1])',
      'for n in z.namelist():',
      '  if not n.endswith("project_settings.config"): E.fromstring(z.read(n))',
    ].join('\n'), file]);
  } finally {
    fs.rmSync(folder, { recursive: true });
  }
  if (!zip.ok) throw new Error('the zip is damaged');
  const model = zip.entries[MODEL].toString('utf8');
  const plates = zip.entries[PLATES].toString('utf8');

  const objects = new Map(elements(model, 'object').map(({ is, inside }) => [is.id, inside]));
  const items = new Map(elements(model, 'item').map(({ is }) => [is.objectid, moveOf(is.transform)]));
  const about = Object.fromEntries(elements(model.split('<resources')[0], 'metadata').map(({ is, inside }) => [is.name, text(inside)]));
  const parts = new Map(elements(plates, 'object').map(({ is, inside }) => [is.id, metadata(inside, 'part')]));

  const plateList = elements(plates, 'plate');
  const columns = Math.ceil(Math.sqrt(plateList.length));
  const placed = new Set<string>();
  return {
    files: zip.names,
    about,
    settings: JSON.parse(zip.entries[SETTINGS].toString('utf8')),
    plates: plateList.map(({ inside }) => {
      const { plater_id: number, plater_name: name } = metadata(inside, 'model_instance');
      // Slicers set the plates out in rows, a fifth of a bed apart.
      const [right, down] = [((Number(number) - 1) % columns) * width * 1.2, Math.floor((Number(number) - 1) / columns) * depth * 1.2];
      return {
        name,
        parts: elements(inside, 'model_instance').map(({ inside: instance }) => {
          const id = metadata(instance, 'none').object_id;
          if (placed.has(id)) throw new Error(`object ${id} is on two plates`);
          placed.add(id);
          const own = parts.get(id);
          const item = items.get(id);
          const whole = objects.get(id);
          if (!own || !item || whole === undefined) throw new Error(`object ${id} is on a plate but not in the model`);
          const [component] = elements(whole, 'component');
          const mesh = component ? objects.get(component.is.objectid)! : whole;
          const inner = moveOf(component?.is.transform);
          const corners = elements(mesh, 'vertex').map(({ is }) => {
            const [x, y, z] = moved(item, moved(inner, [Number(is.x), Number(is.y), Number(is.z)]));
            return [x - right, y + down, z];
          });
          const triangles = elements(mesh, 'triangle').map(({ is }) => [Number(is.v1), Number(is.v2), Number(is.v3)]);
          const edges = new Map<string, number>();
          for (const [a, b, c] of triangles) for (const edge of [[a, b], [b, c], [c, a]]) edges.set(edge.join(), (edges.get(edge.join()) ?? 0) + 1);
          const { name: partName, extruder, ...settings } = own;
          return {
            name: partName,
            filament: Number(extruder) - 1,
            settings,
            triangles: Float64Array.from(triangles.flatMap((t) => t.flatMap((v) => corners[v]))),
            closed: [...edges].every(([edge, times]) => times === 1 && edges.has(edge.split(',').reverse().join())),
          };
        }),
      };
    }),
  };
}

/** Where a part lies: turned a quarter anticlockwise or not, then moved. */
export interface Lying {
  turned: boolean;
  at: readonly [x: number, y: number];
}

/** How a part's own file was turned and moved to lie like this on the bed, or null when its shape changed or it isn't flat on it. */
export function howItLies({ triangles }: ProjectPart, stl: Uint8Array): Lying | null {
  const { positions } = readBinaryStl(stl);
  if (positions.length !== triangles.length) return null;
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-3;
  for (const turned of [false, true]) {
    const onBed = (k: number) => (turned ? [-positions[k + 1], positions[k]] : [positions[k], positions[k + 1]]);
    const [x, y] = onBed(0);
    const at = [triangles[0] - x, triangles[1] - y] as const;
    let same = true;
    for (let k = 0; same && k < positions.length; k += 3) {
      const [px, py] = onBed(k);
      same = near(triangles[k], px + at[0]) && near(triangles[k + 1], py + at[1]) && near(triangles[k + 2], positions[k + 2]);
    }
    if (same) return { turned, at };
  }
  return null;
}

export interface Bed {
  readonly corner: readonly [x: number, y: number];
  readonly size: readonly [width: number, depth: number];
  /** Measured from the bed's front left corner. */
  readonly keepOut: ReadonlyArray<readonly [x0: number, y0: number, x1: number, y1: number]>;
}

const GAP = 4;
const EDGE = 2;
/** Room for rounding in the files and in the shapes grown here. */
const SLACK = 0.02;
const grown = new WeakMap<Uint8Array, Map<string, CrossSection>>();

/** A part seen from above, with its hollows filled in or not, grown by half the gap to its neighbours. Kept, as working it out is slow. */
async function grownFootprint(stl: Uint8Array, turned: boolean, filledIn: boolean): Promise<CrossSection> {
  const known = grown.get(stl) ?? new Map<string, CrossSection>();
  const key = `${turned} ${filledIn}`;
  grown.set(stl, known);
  if (!known.has(key)) {
    const solid = await stlToManifold(stl);
    const seen = solid.project();
    known.set(key, (filledIn ? seen.hull() : seen).offset(GAP / 2 - SLACK, 'Round').rotate(turned ? 90 : 0));
  }
  return known.get(key)!;
}

/**
 * What is wrong with a plate: parts less than 4 mm apart, or less than 2 mm from the bed's edge or from where it can't print.
 * `hollowsFilledIn` measures each part as OrcaSlicer does, by the shape a band pulled tight round it would make.
 */
export async function plateFaults(
  bed: Bed, parts: ReadonlyArray<Lying & { name: string; stl: Uint8Array }>, hollowsFilledIn = false,
): Promise<string[]> {
  const M = await manifold();
  const faults: string[] = [];
  const [left, front] = bed.corner;
  const shapes = await Promise.all(parts.map(async ({ stl, turned, at }) => (await grownFootprint(stl, turned, hollowsFilledIn)).translate([...at])));
  shapes.forEach((shape, i) => {
    const { min, max } = shape.bounds();
    const over = Math.max(left - min[0], front - min[1], max[0] - left - bed.size[0], max[1] - front - bed.size[1]);
    if (over > GAP / 2 - EDGE + SLACK) faults.push(`${parts[i].name} is too near the edge`);
    for (const [x0, y0, x1, y1] of bed.keepOut) {
      const area = M.CrossSection.square([x1 - x0, y1 - y0]).translate([left + x0, front + y0]);
      if (shape.intersect(area).area() > 1e-6) faults.push(`${parts[i].name} is too near where the printer can't print`);
    }
    for (let j = 0; j < i; j++) if (shape.intersect(shapes[j]).area() > 1e-6) faults.push(`${parts[i].name} is too near ${parts[j].name}`);
  });
  for (const shape of shapes) shape.delete();
  return faults;
}
