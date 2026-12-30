// Print Kit: engraves a name on a gift tag, or says why it can't be (BR-42). It loads the geometry kernel and every letter, so only
// the gift tag worker runs it.
import { engraveTag, type TagFace } from '../../domain/print-kit/engrave-tag.ts';
import { layOutName, tidyName, type EngravableTag, type NameRefused } from '../../domain/print-kit/index.ts';
import { loadKernel } from '../../infrastructure/print-kit/index.ts';

export interface TagEngraved {
  readonly ok: true;
  /** The height of a capital, in mm. */
  readonly capitals: number;
  /** The tag to print, 9 coordinates a triangle. */
  readonly triangles: Float32Array<ArrayBuffer>;
  readonly face: TagFace;
}

/** `text` as the Maker typed it, with something in it; `blank` the triangles of the blank tag's file. */
export async function engraveName({ tag, text, blank }: { tag: EngravableTag; text: string; blank: Float32Array }): Promise<TagEngraved | NameRefused> {
  const layout = layOutName(tidyName(text), tag);
  if (!layout.ok) return layout;
  return { ok: true, capitals: layout.capitals, ...engraveTag(await loadKernel(), blank, tag, layout) };
}
