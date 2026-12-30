// The name on the gift tag. It is engraved by itself once typing pauses, or as soon as the Maker leaves the box, and again for the other
// tag when that is picked. Only the last name counts, but a download that was asked for with an earlier one still gets that one.
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { whyRefused, type NamedTag } from '../../domain/maker-session/index.ts';
import { tidyName, withName, type EngravableTag, type Tag } from '../../domain/print-kit/index.ts';
import { engraveName } from '../../infrastructure/maker-session/index.ts';

/** ms without typing before the name is engraved. */
export const TYPING_PAUSE = 600;

export type NameState =
  | { readonly is: 'blank' | 'waiting' | 'engraving' | 'failed' }
  | { readonly is: 'engraved'; readonly made: NamedTag }
  | { readonly is: 'refused'; readonly why: string };
const BLANK: NameState = { is: 'blank' };

/** One name on one tag: waiting for typing to pause, then being engraved, then done. */
class Engraving {
  readonly #tag: EngravableTag;
  readonly #name: string;
  readonly #tell: (state: NameState) => void;
  readonly #stop = new AbortController();
  #timer: ReturnType<typeof setTimeout> | undefined;
  #result: Promise<NamedTag | null> | null = null;
  /** The Maker has gone on to another name or tag. */
  #left = false;
  #downloadsWaiting = 0;

  constructor(tag: EngravableTag, name: string, tell: (state: NameState) => void) {
    this.#tag = tag;
    this.#name = name;
    this.#tell = (state) => {
      if (!this.#left) tell(state);
    };
  }

  /** Wait for typing to pause, from now on. */
  pause(): void {
    if (this.#result) return;
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.start(), TYPING_PAUSE);
    this.#tell({ is: 'waiting' });
  }

  start(): Promise<NamedTag | null> {
    clearTimeout(this.#timer);
    return (this.#result ??= this.#engrave());
  }

  async #engrave(): Promise<NamedTag | null> {
    this.#tell({ is: 'engraving' });
    try {
      const made = await engraveName(this.#tag, this.#name, this.#stop.signal);
      this.#tell(made.ok ? { is: 'engraved', made } : { is: 'refused', why: whyRefused(made, this.#name) });
      return made.ok ? made : null;
    } catch {
      this.#tell({ is: 'failed' });
      return null;
    }
  }

  /** For a download: the tag, or null when it can't be made. It is made for the download even if the Maker goes on, until `signal` aborts. */
  async forDownload(signal: AbortSignal): Promise<NamedTag | null> {
    this.#downloadsWaiting++;
    let waiting = true;
    const done = () => {
      if (!waiting) return;
      waiting = false;
      this.#downloadsWaiting--;
      this.#stopIfUnwanted();
    };
    signal.addEventListener('abort', done, { once: true });
    const made = await this.start();
    done();
    return made;
  }

  leave(): void {
    this.#left = true;
    clearTimeout(this.#timer);
    this.#stopIfUnwanted();
  }

  #stopIfUnwanted(): void {
    if (this.#left && this.#downloadsWaiting === 0) this.#stop.abort();
  }
}

export interface TagName {
  /** As the Maker typed it. */
  readonly text: string;
  /** As it is engraved: empty for a blank tag. */
  readonly name: string;
  readonly state: NameState;
  /** The tag chosen, with its name if it has one, whether or not it is made yet. */
  readonly tag: Tag;
  /** The tag to show in 3D: blank until the name is on it. */
  readonly shown: Tag;
  readonly type: (text: string) => void;
  /** The Maker has left the box. */
  readonly settle: () => void;
  readonly tryAgain: () => void;
  /** The tag as it is asked for now, once its name is on it, or null when the name can't be engraved. */
  readonly whenReady: (signal: AbortSignal) => Promise<Tag | null>;
}

export function useTagName(chosen: Tag): TagName {
  const [text, setText] = useState('');
  /** What the last engraving said, and which name on which tag it was about. */
  const [last, setLast] = useState<{ readonly about: string; readonly state: NameState }>({ about: '', state: BLANK });
  const [attempt, setAttempt] = useState(0);
  const name = chosen.id === 'none' ? '' : tidyName(text);
  const about = `${chosen.id} ${name}`;
  const state: NameState = !name ? BLANK : last.about === about ? last.state : { is: 'waiting' };
  const engraving = useRef<Engraving | null>(null);
  /** The last name there was, so that only typing waits for a pause. */
  const lastName = useRef('');

  // A layout effect, so that a download asked for straight after typing or picking a tag is for that name and tag.
  useLayoutEffect(() => {
    if (chosen.id === 'none' || !name) return;
    const mine = new Engraving(chosen.id, name, (told) => setLast({ about, state: told }));
    engraving.current = mine;
    if (name === lastName.current) void mine.start();
    else mine.pause();
    lastName.current = name;
    return () => {
      mine.leave();
      engraving.current = null;
    };
  }, [chosen.id, name, about, attempt]);

  const type = useCallback((typed: string) => {
    setText(typed);
    engraving.current?.pause(); // a space at the end changes nothing, but it is typing
  }, []);
  const settle = useCallback(() => void engraving.current?.start(), []);
  const tryAgain = useCallback(() => setAttempt((n) => n + 1), []);
  const whenReady = async (signal: AbortSignal): Promise<Tag | null> => {
    if (!engraving.current) return chosen;
    const made = await engraving.current.forDownload(signal);
    return made && withName(chosen, made.stl);
  };

  const made = state.is === 'engraved' ? state.made : null;
  const tag = useMemo(() => (name ? withName(chosen, made?.stl ?? 'not yet') : chosen), [chosen, name, made]);
  return { text, name, state, tag, shown: made ? tag : chosen, type, settle, tryAgain, whenReady };
}
