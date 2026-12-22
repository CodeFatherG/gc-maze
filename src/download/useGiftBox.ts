// The full download: fetches the box parts and the chosen bow, and saves them in one zip with the drawer and sheet.
import { useLayoutEffect, useRef, useState } from 'react';
import { PARTS_DIR, type Bow } from '../print-kit/print-kit.ts';
import { bundleFileName } from '../session/session.ts';
import { partFiles } from './gift-box.ts';
import { saveFile } from './save-file.ts';
import { zipFiles, type ZipEntry } from './zip.ts';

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
  const [progress, setProgress] = useState<{ state: GiftBoxState; bow: Bow }>({ state: 'idle', bow });
  const fetching = useRef<AbortController | null>(null);

  // A layout effect, so a new run has dropped the download before the press on Generate returns.
  useLayoutEffect(() => {
    if (!released) return;
    return () => {
      fetching.current?.abort();
      setProgress((p) => ({ ...p, state: 'idle' }));
    };
  }, [released]);

  const download = async () => {
    if (!released || seed === null) return;
    fetching.current?.abort();
    const controller = new AbortController();
    fetching.current = controller;
    const { signal } = controller;
    const own = files();
    setProgress({ state: 'loading', bow });
    try {
      const parts = await Promise.all(partFiles(bow).map((name) => fetchPart(name, signal)));
      if (signal.aborted) return;
      saveFile(bundleFileName(seed), zipFiles([...own, ...parts]), 'application/zip');
      setProgress({ state: 'idle', bow });
    } catch {
      if (signal.aborted) return;
      controller.abort(); // stop fetching the other parts
      setProgress({ state: 'failed', bow });
    }
  };

  // A failure says nothing about another bow's files.
  const state = progress.state === 'failed' && progress.bow !== bow ? 'idle' : progress.state;
  return [state, () => void download()];
}
