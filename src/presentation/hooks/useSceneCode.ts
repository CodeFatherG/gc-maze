// Loads the 3D code when there is something to show, and opens and closes a 3D view. On a desktop or tablet the view shows by
// itself. On a phone the Maker opens it, and it then stays open for whatever follows until closed: a finger on it turns the
// picture instead of scrolling the page.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import { PHONE_QUERY } from '../components/styles.ts';

export type SceneModule = typeof import('../drawer-scene.ts');

/** The 3D code: asked for only when there is something to show, since it is bigger than the page. */
type Code =
  | { is: 'not-asked' | 'not-loaded' | 'not-supported' }
  | { is: 'loading'; again: boolean }
  | { is: 'ready'; scenes: SceneModule };

/** A phone, upright or on its side, where the picture would fill the screen and catch every swipe. */
export const OPENED_BY_HAND = `${PHONE_QUERY}, (pointer: coarse) and (max-height: 40rem)`;

const isShown = (el: HTMLElement | null): el is HTMLElement => el !== null && el.getClientRects().length > 0;

export interface SceneCode {
  /** The Maker opens and closes this view, as on a phone. */
  byHand: boolean;
  opened: boolean;
  code: Code;
  /** The button on show while the picture isn't: it opens the view on a phone, or tries a failed load again. */
  opener: RefObject<HTMLButtonElement | null>;
  /** What is around the picture; it takes the focus when the picture shows. */
  group: RefObject<HTMLDivElement | null>;
  /** Open the view, loading the code if it isn't there yet. */
  show: () => void;
  close: () => void;
  /** The browser refused to show 3D. */
  onUnsupported: () => void;
  /** Call before the picture takes the button's place, so that focus moves along with it. */
  followFocus: () => void;
}

/**
 * `subject`: what to show, or null while there is nothing. Every new one is a new try, so a view that failed for the last
 * one may still come up. `pictureShown`: for a picture that shows only some time after the code is there.
 */
export function useSceneCode(subject: object | null, pictureShown = true): SceneCode {
  const byHand = useMediaQuery(OPENED_BY_HAND, { noSsr: true });
  const [opened, setOpened] = useState(false);
  const [code, setCode] = useState<Code>({ is: 'not-asked' });
  const loading = useRef(false);
  const ready = useRef(false);
  const opener = useRef<HTMLButtonElement>(null);
  const group = useRef<HTMLDivElement>(null);
  /** The button and the picture replace each other, so focus moves along, unless the Maker has gone elsewhere. */
  const moveFocus = useRef(false);

  const followFocus = useCallback(() => {
    moveFocus.current = opener.current !== null && document.activeElement === opener.current;
  }, []);
  const show = useCallback(() => {
    setOpened(true);
    if (loading.current) return;
    if (ready.current) {
      followFocus();
      return;
    }
    loading.current = true;
    setCode((last) => ({ is: 'loading', again: last.is === 'not-loaded' }));
    import('../drawer-scene.ts').then(
      (scenes) => {
        loading.current = false;
        ready.current = true;
        followFocus();
        setCode({ is: 'ready', scenes });
      },
      () => {
        loading.current = false;
        setCode({ is: 'not-loaded' });
      },
    );
  }, [followFocus]);
  const close = useCallback(() => {
    moveFocus.current = true;
    setOpened(false);
  }, []);
  const onUnsupported = useCallback(() => {
    ready.current = false;
    setCode({ is: 'not-supported' });
  }, []);

  useEffect(() => {
    if (subject && (opened || !byHand)) show();
  }, [subject, byHand, opened, show]);

  useLayoutEffect(() => {
    if (code.is === 'not-supported') {
      // The picture has just gone. If it took the focus with it, the button that is back takes it.
      if (document.activeElement === document.body) opener.current?.focus();
    } else if (moveFocus.current) {
      (isShown(group.current) ? group.current : opener.current)?.focus();
    }
    moveFocus.current = false;
  }, [code, opened, pictureShown]);

  return { byHand, opened, code, opener, group, show, close, onUnsupported, followFocus };
}
