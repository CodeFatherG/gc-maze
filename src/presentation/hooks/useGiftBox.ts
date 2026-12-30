// The downloads, as the page drives them: Maker Session puts the zip and the print project together (all parts or nothing); this keeps
// how each is going, drops them when the drawer is withdrawn, and saves them. They and the gift tag's own file wait for the name on the tag
// to be engraved. The print notes and the licence save at once.
import { useLayoutEffect, useRef, useState } from 'react';
import type { Base, Bow, Extra, PresentColours, Printer } from '../../domain/print-kit/index.ts';
import { assembleFile, assembleGiftBox, ProjectNotMade, type GiftBoxRequest } from '../../application/maker-session/index.ts';
import { fetchFile, makeProject, saveFile, type ZipEntry } from '../../infrastructure/maker-session/index.ts';
import type { TagName } from './useTagName.ts';

export type DownloadState = 'idle' | 'loading' | 'failed' | 'project failed' | 'name not engraved';
/** What takes time to put together. */
type Assembled = 'zip' | 'project' | 'tag';

const TYPES = { zip: 'application/zip', project: 'model/3mf', tag: 'model/stl', notes: 'text/plain', licence: 'text/plain' } as const;
const IDLE: Readonly<Record<Assembled, DownloadState>> = { zip: 'idle', project: 'idle', tag: 'idle' };

/** What the Maker has made and picked, which each download holds as it was when it was asked for. */
interface Picked {
  /** The seed the latest released drawer and sheet were made from, or null while there are none. */
  seed: number | null;
  /** Gives that drawer and sheet. */
  files: () => readonly ZipEntry[];
  bow: Bow;
  base: Base;
  tagName: TagName;
  extras: readonly Extra[];
  colours: PresentColours;
  printer: Printer | null;
}

export interface GiftBoxDownloads {
  readonly states: Readonly<Record<Assembled, DownloadState>>;
  readonly download: (which: keyof typeof TYPES) => void;
}

/** Asking for the zip, the project or the tag again drops the one under way; asking for one never drops the other. */
export function useGiftBox({ seed, files, bow, base, tagName, extras, colours, printer }: Picked): GiftBoxDownloads {
  const released = seed !== null;
  const { tag, text } = tagName;
  const [states, setStates] = useState(IDLE);
  const setState = (of: Assembled, state: DownloadState) => setStates((all) => ({ ...all, [of]: state }));
  const fetching = useRef<Partial<Record<Assembled, AbortController>>>({});

  // A layout effect, so a new run has dropped the downloads before the press that started it returns.
  useLayoutEffect(() => {
    if (!released) return;
    const underWay = fetching.current;
    return () => {
      Object.values(underWay).forEach((controller) => controller.abort());
      setStates(IDLE);
    };
  }, [released]);

  // A failure told before another base, bow, tag, extra or printer was picked says nothing about the new one's files.
  // One that comes later is still told. It goes by what the Maker picked and typed: a name that has just been engraved is nobody's choice.
  useLayoutEffect(() => {
    const stillTold = (state: DownloadState) => (state === 'loading' ? state : 'idle');
    setStates(({ zip, project, tag: alone }) => ({ zip: stillTold(zip), project: stillTold(project), tag: stillTold(alone) }));
  }, [bow, base, tag.id, text, extras, printer]);

  // Without a printer the list has no project, and so nowhere to say how it is going.
  useLayoutEffect(() => {
    if (printer) return;
    fetching.current.project?.abort();
    setState('project', 'idle');
  }, [printer]);

  // Nor has a blank tag, which is one of the site's own files.
  useLayoutEffect(() => {
    if (tag.engraved) return;
    fetching.current.tag?.abort();
    setState('tag', 'idle');
  }, [tag.engraved]);

  const requestFor = (of: number, signal: AbortSignal): GiftBoxRequest => (
    { seed: of, bow, base, tag, extras, colours, own: files(), fetchFile, signal, project: printer ? { printer, make: makeProject } : undefined });

  const assemble = async (which: Assembled, of: number) => {
    fetching.current[which]?.abort();
    const controller = new AbortController();
    fetching.current[which] = controller;
    const { signal } = controller;
    const asked = requestFor(of, signal);
    setState(which, 'loading');
    try {
      const ready = await tagName.whenReady(signal);
      if (signal.aborted) return;
      if (!ready) {
        setState(which, 'name not engraved');
        return;
      }
      const request = { ...asked, tag: ready };
      const { name, bytes } = await (which === 'zip' ? assembleGiftBox(request) : assembleFile(which, request));
      if (signal.aborted) return;
      saveFile(name, bytes, TYPES[which]);
      setState(which, 'idle');
    } catch (error) {
      if (signal.aborted) return;
      controller.abort(); // stop fetching the other parts
      setState(which, error instanceof ProjectNotMade ? 'project failed' : 'failed');
    }
  };

  const download = async (which: keyof typeof TYPES) => {
    if (seed === null) return;
    if (which === 'zip' || which === 'project' || which === 'tag') return assemble(which, seed);
    const { name, bytes } = await assembleFile(which, requestFor(seed, new AbortController().signal));
    saveFile(name, bytes, TYPES[which]);
  };

  return { states, download: (which) => void download(which) };
}
