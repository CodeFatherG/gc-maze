// The full download: fetches the box parts and the chosen bow, and saves them in one zip with the drawer, the sheet and
// the print notes for that bow.
import { useLayoutEffect, useRef, useState } from 'react';
import { PARTS_DIR, type Bow } from '../../domain/print-kit/print-kit.ts';
import { printNotesText } from '../../domain/print-kit/print-notes.ts';
import { bundleFileName, PRINT_NOTES_FILE } from '../../domain/maker-session/session.ts';
import { partFiles } from '../../domain/maker-session/gift-box.ts';
import { saveFile } from '../../infrastructure/maker-session/save-file.ts';
import { zipFiles, type ZipEntry } from '../../infrastructure/maker-session/zip.ts';

export type GiftBoxState = 'idle' | 'loading' | 'failed';

/** One of the site's own part files; throws when the site can't give it. */
async function fetchPart(name: string, signal: AbortSignal): Promise<ZipEntry> {
  const response = await fetch(PARTS_DIR + name, { signal });
  // Some hosts answer for a missing file with a page of the site and status 200.
  const isPage = response.headers.get('Content-Type')?.includes('text/html');
  if (!response.ok || isPage) throw new Error(`${name} could not be loaded`);
  return { name, bytes: new Uint8Array(await response.arrayBuffer()) };
}

/**
 * [state, download()]. `files` gives the latest released drawer and sheet; `seed` is the seed they were made from. A
 * download holds the files and the bow as they were when it was asked for, and is dropped when another is asked for or
 * the drawer is withdrawn.
 */
export function useGiftBox(
  released: boolean,
  seed: number | null,
  files: () => readonly ZipEntry[],
  bow: Bow,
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

  // A failure told before another bow was picked says nothing about that bow's files. One that comes later is still told.
  useLayoutEffect(() => setState((s) => (s === 'failed' ? 'idle' : s)), [bow]);

  const download = async () => {
    if (!released || seed === null) return;
    fetching.current?.abort();
    const controller = new AbortController();
    fetching.current = controller;
    const { signal } = controller;
    const own = files();
    const notes: ZipEntry = { name: PRINT_NOTES_FILE, bytes: new TextEncoder().encode(printNotesText(bow)) };
    setState('loading');
    try {
      const parts = await Promise.all(partFiles(bow).map((name) => fetchPart(name, signal)));
      if (signal.aborted) return;
      saveFile(bundleFileName(seed), zipFiles([...own, ...parts, notes]), 'application/zip');
      setState('idle');
    } catch {
      if (signal.aborted) return;
      controller.abort(); // stop fetching the other parts
      setState('failed');
    }
  };

  return [state, () => void download()];
}
