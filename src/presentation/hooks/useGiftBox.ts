// The full download, as the page drives it: Maker Session puts the zip together (all parts or nothing); this keeps the
// download's state, drops it when the drawer is withdrawn, and saves the zip.
import { useLayoutEffect, useRef, useState } from 'react';
import type { Base, Bow, Extra, PresentColours, Printer, Tag } from '../../domain/print-kit/index.ts';
import { assembleGiftBox, ProjectNotMade } from '../../application/maker-session/index.ts';
import { fetchFile, makeProject, saveFile, type ZipEntry } from '../../infrastructure/maker-session/index.ts';

export type GiftBoxState = 'idle' | 'loading' | 'failed' | 'project failed';

/**
 * [state, download()]. `files` gives the latest released drawer and sheet; `seed` is the seed they were made from. A
 * download holds the files, the base, the bow, the tag, the extras, the colours and the printer as they were when it was asked for, and is dropped when
 * another is asked for or the drawer is withdrawn.
 */
export function useGiftBox(
  released: boolean,
  seed: number | null,
  files: () => readonly ZipEntry[],
  bow: Bow,
  base: Base,
  tag: Tag,
  extras: readonly Extra[],
  colours: PresentColours,
  printer: Printer | null,
): [state: GiftBoxState, download: () => void] {
  const [state, setState] = useState<GiftBoxState>('idle');
  const fetching = useRef<AbortController | null>(null);

  // A layout effect, so a new run has dropped the download before the press that started it returns.
  useLayoutEffect(() => {
    if (!released) return;
    return () => {
      fetching.current?.abort();
      setState('idle');
    };
  }, [released]);

  // A failure told before another base, bow, tag, extra or printer was picked says nothing about the new one's files.
  // One that comes later is still told.
  useLayoutEffect(() => setState((s) => (s === 'loading' ? s : 'idle')), [bow, base, tag, extras, printer]);

  const download = async () => {
    if (!released || seed === null) return;
    fetching.current?.abort();
    const controller = new AbortController();
    fetching.current = controller;
    const { signal } = controller;
    const own = files();
    const project = printer ? { printer, make: makeProject } : undefined;
    setState('loading');
    try {
      const box = await assembleGiftBox({ seed, bow, base, tag, extras, colours, own, fetchFile, signal, project });
      if (signal.aborted) return;
      saveFile(box.name, box.bytes, 'application/zip');
      setState('idle');
    } catch (error) {
      if (signal.aborted) return;
      controller.abort(); // stop fetching the other parts
      setState(error instanceof ProjectNotMade ? 'project failed' : 'failed');
    }
  };

  return [state, () => void download()];
}
