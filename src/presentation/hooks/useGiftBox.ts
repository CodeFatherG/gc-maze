// The full download, as the page drives it: Maker Session puts the zip together (all parts or nothing); this keeps the
// download's state, drops it when the drawer is withdrawn, and saves the zip.
import { useLayoutEffect, useRef, useState } from 'react';
import type { Base, Bow, PresentColours } from '../../domain/print-kit/index.ts';
import { assembleGiftBox } from '../../application/maker-session/index.ts';
import { fetchFile, saveFile, type ZipEntry } from '../../infrastructure/maker-session/index.ts';

export type GiftBoxState = 'idle' | 'loading' | 'failed';

/**
 * [state, download()]. `files` gives the latest released drawer and sheet; `seed` is the seed they were made from. A
 * download holds the files, the base, the bow and the colours as they were when it was asked for, and is dropped when
 * another is asked for or the drawer is withdrawn.
 */
export function useGiftBox(
  released: boolean,
  seed: number | null,
  files: () => readonly ZipEntry[],
  bow: Bow,
  base: Base,
  colours: PresentColours,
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

  // A failure told before another base or bow was picked says nothing about the new one's files.
  // One that comes later is still told.
  useLayoutEffect(() => setState((s) => (s === 'failed' ? 'idle' : s)), [bow, base]);

  const download = async () => {
    if (!released || seed === null) return;
    fetching.current?.abort();
    const controller = new AbortController();
    fetching.current = controller;
    const { signal } = controller;
    const own = files();
    setState('loading');
    try {
      const box = await assembleGiftBox({ seed, bow, base, colours, own, fetchFile, signal });
      if (signal.aborted) return;
      saveFile(box.name, box.bytes, 'application/zip');
      setState('idle');
    } catch {
      if (signal.aborted) return;
      controller.abort(); // stop fetching the other parts
      setState('failed');
    }
  };

  return [state, () => void download()];
}
