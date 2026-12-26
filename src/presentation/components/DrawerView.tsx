// Step 2: the drawer in 3D, beside the map, as soon as it can be downloaded. On a phone the Maker opens it.
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import useMediaQuery from '@mui/material/useMediaQuery';
import ScenePicture, { sceneButton, scenePanel, type SceneNames } from './ScenePicture.tsx';
import { TONES, hint, message } from './styles.ts';
import { TOKENS } from '../theme/tokens.ts';
import { useSceneCode, type SceneModule } from '../hooks/useSceneCode.ts';
import { VIEW_LOADING, VIEW_MIRRORED, VIEW_NOT_LOADED, VIEW_NOT_SUPPORTED, VIEW_WAITING, seedInWords, type MazeKind } from '../../domain/maker-session/index.ts';
import type { DrawerScene } from '../drawer-scene.ts';

const NAMES: SceneNames = {
  group: '3D view of the drawer', left: 'Turn left', right: 'Turn right', up: 'Tilt up', down: 'Tilt down',
  closer: 'Zoom in', further: 'Zoom out', reset: 'Reset view', close: 'Close 3D view',
};

/** One drawer's picture and its buttons. A canvas can be drawn on by one scene only, so mount a new one for each drawer. */
function Picture({ seed, mazeKind, drawer, scenes, group, onUnsupported, onClose }: {
  seed: number; mazeKind: MazeKind; drawer: ArrayBuffer; scenes: SceneModule; group: RefObject<HTMLDivElement | null>;
  onUnsupported: () => void; onClose: (() => void) | null;
}) {
  const dark = useMediaQuery('(prefers-color-scheme: dark)', { noSsr: true });
  const colour = TOKENS[dark ? 'dark' : 'light'].primary;
  const firstColour = useRef(colour);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<DrawerScene | null>(null);

  useLayoutEffect(() => {
    try {
      scene.current = scenes.showDrawer(canvas.current!, drawer, firstColour.current); // the canvas is always rendered
    } catch {
      onUnsupported();
    }
    return () => {
      scene.current?.dispose();
      scene.current = null;
    };
  }, [scenes, drawer, onUnsupported]);
  useLayoutEffect(() => scene.current?.recolour(colour), [colour]);

  return (
    <ScenePicture names={NAMES} label={`3D view of the drawer for seed ${seedInWords(seed, mazeKind)}`} canvas={canvas} scene={scene} group={group} onClose={onClose}>
      <Box component="p" sx={hint}>{VIEW_MIRRORED}</Box>
    </ScenePicture>
  );
}

/** drawer: the released drawer's file, or null while there is none to show. */
export default function DrawerView({ seed, mazeKind, drawer }: { seed: number; mazeKind: MazeKind; drawer: ArrayBuffer | null }) {
  const { byHand, opened, code, opener, group, show, close, onUnsupported } = useSceneCode(drawer);

  const retry = !byHand && (code.is === 'not-loaded' || (code.is === 'loading' && code.again));
  let told: ReactNode = null;
  if (code.is === 'loading') told = <Box component="p" sx={hint}>{VIEW_LOADING}</Box>;
  else if (code.is === 'not-loaded') told = <Box component="p" sx={{ ...message, ...TONES.problem }}>{VIEW_NOT_LOADED}</Box>;
  else if (code.is === 'not-supported') told = <Box component="p" sx={{ ...message, ...TONES.notice }}>{VIEW_NOT_SUPPORTED}</Box>;
  else if (!drawer && !byHand) told = <Box component="p" sx={hint}>{VIEW_WAITING}</Box>;

  return (
    <Box sx={{ ...scenePanel, flex: '999 1 18rem' }}>
      {opened && drawer && code.is === 'ready' ? (
        <Picture seed={seed} mazeKind={mazeKind} drawer={drawer} scenes={code.scenes} group={group} onUnsupported={onUnsupported} onClose={byHand ? close : null} />
      ) : (byHand || retry) && (
        <Button key={byHand ? 'open' : 'retry'} ref={opener} variant="outlined" disabled={!drawer} onClick={show} sx={sceneButton}>
          {byHand ? 'View drawer in 3D' : 'Try again'}
        </Button>
      )}
      <Box aria-live="polite" sx={{ '& > p': { mt: '0.75rem' } }}>{told}</Box>
    </Box>
  );
}
