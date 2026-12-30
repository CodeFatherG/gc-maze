// Gets the files of the present on show. A file that loaded is kept for the visit, so going back to a bow is quick. The full
// download never uses these: it fetches its own, so what the picture did can't change what the Maker saves.
import { useCallback, useRef } from 'react';
import { presentParts } from '../../domain/maker-session/index.ts';
import { PARTS_DIR, type Base, type Bow, type Extra, type Tag } from '../../domain/print-kit/index.ts';
import { fetchFile } from '../../infrastructure/maker-session/index.ts';
import type { ScenePart } from '../drawer-scene.ts';

export interface PresentFiles {
  /** Every part of the present with this drawer, bow, base, tag and extras; rejects when a file can't be loaded. */
  get(drawer: ArrayBuffer, bow: Bow, base: Base, tag: Tag, extras: readonly Extra[]): Promise<ScenePart[]>;
  /** Fetch the files of this bow, base, tag and extras again next time: one of them can't be read. */
  forget(bow: Bow, base: Base, tag: Tag, extras: readonly Extra[]): void;
}

/**
 * What the picture calls an engraved tag. It keeps the shape it has for a part whose name it knows, so every engraving needs a name of
 * its own, or one Maker's name could show in place of another.
 */
const engravings = new WeakMap<Uint8Array, string>();
let engraved = 0;
function engravingName(file: string, made: Uint8Array): string {
  const name = engravings.get(made) ?? `${file} ${++engraved}`;
  engravings.set(made, name);
  return name;
}

export function usePresentParts(): PresentFiles {
  const kept = useRef(new Map<string, Promise<ArrayBuffer>>());

  const get = useCallback(async (drawer: ArrayBuffer, bow: Bow, base: Base, tag: Tag, extras: readonly Extra[]) => {
    const { signal } = new AbortController(); // never stopped: a file asked for is worth keeping
    return Promise.all(presentParts(bow, base, tag, extras).map(async ({ file, made, colour, place, off }): Promise<ScenePart> => {
      if (file === null) return { name: 'drawer', stl: drawer, colour, place, off };
      if (made === 'not yet') throw new Error('the gift tag has not been engraved');
      if (made !== 'served') return { name: engravingName(file, made), stl: made.buffer, colour, place, off };
      let stl = kept.current.get(file);
      if (!stl) {
        const asked = fetchFile(PARTS_DIR + file, signal).then((bytes) => new Uint8Array(bytes).buffer);
        kept.current.set(file, asked); // kept while it loads too, so picking another bow meanwhile doesn't ask twice
        asked.catch(() => {
          if (kept.current.get(file) === asked) kept.current.delete(file);
        });
        stl = asked;
      }
      return { name: file, stl: await stl, colour, place, off };
    }));
  }, []);
  const forget = useCallback((bow: Bow, base: Base, tag: Tag, extras: readonly Extra[]) => {
    for (const { file } of presentParts(bow, base, tag, extras)) if (file !== null) kept.current.delete(file);
  }, []);
  return useRef<PresentFiles>({ get, forget }).current;
}
