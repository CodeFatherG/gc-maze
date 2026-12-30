// Maker Session: makes the file of a gift tag with a name on it. It loads the geometry kernel, so only the gift tag worker runs it
// (worker/gift-tag-worker.ts).
import type { Engraved, TagNameRequest } from '../../domain/maker-session/index.ts';
import { readStl } from '../../infrastructure/maker-session/read-stl.ts';
import { writeStl } from '../../infrastructure/maker-session/write-stl.ts';
import { engraveName } from '../print-kit/index.ts';

/** The tag to print, or why the name can't go on it. Throws when the blank tag can't be read or the kernel doesn't load. */
export async function engraveTagFile({ tag, text, blank }: TagNameRequest): Promise<Engraved> {
  const engraved = await engraveName({ tag, text, blank: readStl(blank) });
  return engraved.ok ? { ok: true, stl: writeStl(engraved.triangles), face: engraved.face } : engraved;
}
