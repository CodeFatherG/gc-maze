// Step 2: the drawer in 3D, beside the map, once the Maker asks for it. It stays open for the drawers that follow, until
// the Maker closes it, and shows only a drawer that can be downloaded.
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import useMediaQuery from '@mui/material/useMediaQuery';
import { PHONE, TONES, c, hint, message, outlined } from './styles.ts';
import { ring } from '../theme/theme.ts';
import { TOKENS } from '../theme/tokens.ts';
import { VIEW_LOADING, VIEW_MIRRORED, VIEW_NOT_LOADED, VIEW_NOT_SUPPORTED } from '../../domain/maker-session/index.ts';
import type { DrawerScene } from '../drawer-scene.ts';

type ShowDrawer = typeof import('../drawer-scene.ts').showDrawer;

type View =
  | { is: 'closed' | 'loading' | 'not-loaded' | 'not-supported' }
  | { is: 'open'; show: ShowDrawer };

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
  onUnsupported: () => void; onClose: () => void;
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
        <Button variant="outlined" onClick={onClose} sx={button}>Close 3D view</Button>
      </Box>
      <Box component="p" sx={hint}>{VIEW_MIRRORED}</Box>
    </Box>
  );
}

/** drawer: the released drawer's file, or null while there is none to show. */
export default function DrawerView({ seed, drawer }: { seed: number; drawer: ArrayBuffer | null }) {
  const [view, setView] = useState<View>({ is: 'closed' });
  const opener = useRef<HTMLButtonElement>(null);
  const group = useRef<HTMLDivElement>(null);
  /** Opening and closing swap the button for the picture, so focus moves along, unless the Maker has gone elsewhere. */
  const moveFocus = useRef(false);

  const open = () => {
    if (view.is === 'loading') return;
    setView({ is: 'loading' });
    import('../drawer-scene.ts').then(
      ({ showDrawer }) => {
        moveFocus.current = document.activeElement === opener.current;
        setView({ is: 'open', show: showDrawer });
      },
      () => setView({ is: 'not-loaded' }),
    );
  };
  const close = () => {
    moveFocus.current = true;
    setView({ is: 'closed' });
  };
  const onUnsupported = useCallback(() => setView({ is: 'not-supported' }), []);

  useLayoutEffect(() => {
    if (view.is === 'not-supported') {
      // The picture has just gone. If it took the focus with it, the button that is back takes it.
      if (document.activeElement === document.body) opener.current?.focus();
    } else if (moveFocus.current) {
      (view.is === 'open' ? group : opener).current?.focus();
    }
    moveFocus.current = false;
  }, [view]);

  let told: ReactNode = null;
  if (view.is === 'loading') told = <Box component="p" sx={hint}>{VIEW_LOADING}</Box>;
  if (view.is === 'not-loaded') told = <Box component="p" sx={{ ...message, ...TONES.problem }}>{VIEW_NOT_LOADED}</Box>;
  if (view.is === 'not-supported') told = <Box component="p" sx={{ ...message, ...TONES.notice }}>{VIEW_NOT_SUPPORTED}</Box>;

  return (
    <Box sx={{ flex: '999 1 18rem', minWidth: 0, minHeight: '27rem', boxSizing: 'border-box', p: '0.75rem', display: 'flex',
      flexDirection: 'column', alignItems: 'center', justifyContent: 'center', border: '1px solid',
      borderColor: c('pine.border'), borderRadius: '16px', bgcolor: c('pine.sunken'), [PHONE]: { minHeight: 0 } }}>
      {view.is === 'open' && drawer ? (
        <Picture seed={seed} drawer={drawer} show={view.show} group={group} onUnsupported={onUnsupported} onClose={close} />
      ) : (
        <Button ref={opener} variant="outlined" disabled={!drawer} onClick={open} sx={button}>View drawer in 3D</Button>
      )}
      <Box aria-live="polite" sx={{ '& > p': { mt: '0.75rem' } }}>{told}</Box>
    </Box>
  );
}
