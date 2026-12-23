// Step 2: the drawer in 3D, beside the map, as soon as it can be downloaded. On a phone the Maker opens it, and it then
// stays open for the drawers that follow until closed: a finger on it turns the drawer instead of scrolling the page.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import useMediaQuery from '@mui/material/useMediaQuery';
import { PHONE_QUERY, TONES, c, hint, message, outlined } from './styles.ts';
import { ring } from '../theme/theme.ts';
import { TOKENS } from '../theme/tokens.ts';
import { VIEW_LOADING, VIEW_MIRRORED, VIEW_NOT_LOADED, VIEW_NOT_SUPPORTED, VIEW_WAITING } from '../../domain/maker-session/index.ts';
import type { DrawerScene } from '../drawer-scene.ts';

type ShowDrawer = typeof import('../drawer-scene.ts').showDrawer;

/** The 3D code: asked for only when there is a drawer to show, since it is bigger than the page. */
type Code =
  | { is: 'not-asked' | 'not-loaded' | 'not-supported' }
  | { is: 'loading'; again: boolean }
  | { is: 'ready'; show: ShowDrawer };

/** A phone, upright or on its side, where the picture would fill the screen and catch every swipe. */
const OPENED_BY_HAND = `${PHONE_QUERY}, (pointer: coarse) and (max-height: 40rem)`;

const STEP = Math.PI / 12;
const CLOSER = 1.25;

/** The buttons that move the drawer: what each says, its picture (on a 16 by 16 grid), and what it does. */
const MOVES: ReadonlyArray<readonly [name: string, path: string, move: (scene: DrawerScene) => void]> = [
  ['Turn left', 'M10 3L5 8l5 5', (scene) => scene.turn(STEP, 0)],
  ['Turn right', 'M6 3l5 5-5 5', (scene) => scene.turn(-STEP, 0)],
  ['Tilt up', 'M3 10l5-5 5 5', (scene) => scene.turn(0, STEP)],
  ['Tilt down', 'M3 6l5 5 5-5', (scene) => scene.turn(0, -STEP)],
  ['Zoom in', 'M3 8h10M8 3v10', (scene) => scene.zoom(CLOSER)],
  ['Zoom out', 'M3 8h10', (scene) => scene.zoom(1 / CLOSER)],
];

const button = {
  ...outlined, minHeight: 44, bgcolor: 'background.paper', color: 'primary.main',
  '&.Mui-disabled': { ...outlined['&.Mui-disabled'], color: 'primary.main' },
};

/** One drawer's picture and its buttons. A canvas can be drawn on by one scene only, so mount a new one for each drawer. */
function Picture({ seed, drawer, show, group, onUnsupported, onClose }: {
  seed: number; drawer: ArrayBuffer; show: ShowDrawer; group: RefObject<HTMLDivElement | null>;
  onUnsupported: () => void; onClose: (() => void) | null;
}) {
  const dark = useMediaQuery('(prefers-color-scheme: dark)', { noSsr: true });
  const colour = TOKENS[dark ? 'dark' : 'light'].primary;
  const firstColour = useRef(colour);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<DrawerScene | null>(null);

  useLayoutEffect(() => {
    try {
      scene.current = show(canvas.current!, drawer, firstColour.current); // the canvas is always rendered
    } catch {
      onUnsupported();
    }
    return () => {
      scene.current?.dispose();
      scene.current = null;
    };
  }, [show, drawer, onUnsupported]);
  useLayoutEffect(() => scene.current?.recolour(colour), [colour]);

  return (
    <Box ref={group} role="group" aria-label="3D view of the drawer" tabIndex={-1}
      sx={{ width: '100%', borderRadius: '10px', '&:focus': { outline: 'none' }, '&:focus-visible': (theme) => ring(theme) }}>
      <Box component="canvas" ref={canvas} role="img" aria-label={`3D view of the drawer for seed ${seed}`}
        sx={{ display: 'block', width: '100%', height: '20rem', cursor: 'grab', '&:active': { cursor: 'grabbing' } }} />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(44px, 1fr))', gap: '0.25rem', mt: '0.5rem' }}>
        {MOVES.map(([name, path, move]) => (
          <Button key={name} variant="outlined" aria-label={name} title={name} onClick={() => scene.current && move(scene.current)}
            sx={{ ...button, minWidth: 44, p: 0 }}>
            <Box component="svg" viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
              <path d={path} fill="none" stroke="currentColor" strokeWidth="2" />
            </Box>
          </Button>
        ))}
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', mt: '0.25rem', '& > button': { flex: '1 1 auto', px: '0.75rem' } }}>
        <Button variant="outlined" onClick={() => scene.current?.reset()} sx={button}>Reset view</Button>
        {onClose && <Button variant="outlined" onClick={onClose} sx={button}>Close 3D view</Button>}
      </Box>
      <Box component="p" sx={hint}>{VIEW_MIRRORED}</Box>
    </Box>
  );
}

/** drawer: the released drawer's file, or null while there is none to show. */
export default function DrawerView({ seed, drawer }: { seed: number; drawer: ArrayBuffer | null }) {
  const byHand = useMediaQuery(OPENED_BY_HAND, { noSsr: true });
  const [opened, setOpened] = useState(false);
  const [code, setCode] = useState<Code>({ is: 'not-asked' });
  const loading = useRef(false);
  const ready = useRef(false);
  /** The button on show while the picture isn't: it opens the view on a phone, or tries a failed load again. */
  const opener = useRef<HTMLButtonElement>(null);
  const group = useRef<HTMLDivElement>(null);
  /** The button and the picture replace each other, so focus moves along, unless the Maker has gone elsewhere. */
  const moveFocus = useRef(false);

  const show = useCallback(() => {
    const onButton = () => opener.current !== null && document.activeElement === opener.current;
    setOpened(true);
    if (loading.current) return;
    if (ready.current) {
      moveFocus.current = onButton();
      return;
    }
    loading.current = true;
    setCode((last) => ({ is: 'loading', again: last.is === 'not-loaded' }));
    import('../drawer-scene.ts').then(
      ({ showDrawer }) => {
        loading.current = false;
        ready.current = true;
        moveFocus.current = onButton();
        setCode({ is: 'ready', show: showDrawer });
      },
      () => {
        loading.current = false;
        setCode({ is: 'not-loaded' });
      },
    );
  }, []);
  const close = () => {
    moveFocus.current = true;
    setOpened(false);
  };
  const onUnsupported = useCallback(() => {
    ready.current = false;
    setCode({ is: 'not-supported' });
  }, []);

  // Every new drawer is a new try, so a view that failed for the last one may still come up.
  useEffect(() => {
    if (drawer && (opened || !byHand)) show();
  }, [drawer, byHand, opened, show]);

  useLayoutEffect(() => {
    if (code.is === 'not-supported') {
      // The picture has just gone. If it took the focus with it, the button that is back takes it.
      if (document.activeElement === document.body) opener.current?.focus();
    } else if (moveFocus.current) {
      (group.current ?? opener.current)?.focus();
    }
    moveFocus.current = false;
  }, [code, opened]);

  const retry = !byHand && (code.is === 'not-loaded' || (code.is === 'loading' && code.again));
  let told: ReactNode = null;
  if (code.is === 'loading') told = <Box component="p" sx={hint}>{VIEW_LOADING}</Box>;
  else if (code.is === 'not-loaded') told = <Box component="p" sx={{ ...message, ...TONES.problem }}>{VIEW_NOT_LOADED}</Box>;
  else if (code.is === 'not-supported') told = <Box component="p" sx={{ ...message, ...TONES.notice }}>{VIEW_NOT_SUPPORTED}</Box>;
  else if (!drawer && !byHand) told = <Box component="p" sx={hint}>{VIEW_WAITING}</Box>;

  return (
    <Box sx={{ flex: '999 1 18rem', minWidth: 0, minHeight: '27rem', boxSizing: 'border-box', p: '0.75rem', display: 'flex',
      flexDirection: 'column', alignItems: 'center', justifyContent: 'center', border: '1px solid',
      borderColor: c('pine.border'), borderRadius: '16px', bgcolor: c('pine.sunken'), [`@media ${OPENED_BY_HAND}`]: { minHeight: 0 } }}>
      {opened && drawer && code.is === 'ready' ? (
        <Picture seed={seed} drawer={drawer} show={code.show} group={group} onUnsupported={onUnsupported} onClose={byHand ? close : null} />
      ) : (byHand || retry) && (
        <Button key={byHand ? 'open' : 'retry'} ref={opener} variant="outlined" disabled={!drawer} onClick={show} sx={button}>
          {byHand ? 'View drawer in 3D' : 'Try again'}
        </Button>
      )}
      <Box aria-live="polite" sx={{ '& > p': { mt: '0.75rem' } }}>{told}</Box>
    </Box>
  );
}
