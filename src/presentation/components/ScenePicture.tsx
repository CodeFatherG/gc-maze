// A 3D picture with the buttons that move it, for those who can't drag it.
import type { ReactNode, RefObject } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { c, outlined } from './styles.ts';
import { ring } from '../theme/theme.ts';
import { OPENED_BY_HAND } from '../hooks/useSceneCode.ts';
import type { SceneView } from '../drawer-scene.ts';

const STEP = Math.PI / 12;
const CLOSER = 1.25;

type Move = 'left' | 'right' | 'up' | 'down' | 'closer' | 'further';

/** The buttons that move the picture: the picture on each (on a 16 by 16 grid), and what it does. */
const MOVES: ReadonlyArray<readonly [move: Move, path: string, act: (scene: SceneView) => void]> = [
  ['left', 'M10 3L5 8l5 5', (scene) => scene.turn(STEP, 0)],
  ['right', 'M6 3l5 5-5 5', (scene) => scene.turn(-STEP, 0)],
  ['up', 'M3 10l5-5 5 5', (scene) => scene.turn(0, STEP)],
  ['down', 'M3 6l5 5 5-5', (scene) => scene.turn(0, -STEP)],
  ['closer', 'M3 8h10M8 3v10', (scene) => scene.zoom(CLOSER)],
  ['further', 'M3 8h10', (scene) => scene.zoom(1 / CLOSER)],
];

/** What the picture and its buttons are called. A page with two pictures needs different names for each. */
export interface SceneNames extends Readonly<Record<Move, string>> {
  readonly group: string;
  readonly reset: string;
  readonly close: string;
}

export const sceneButton = {
  ...outlined, minHeight: 44, bgcolor: 'background.paper', color: 'primary.main',
  '&.Mui-disabled': { ...outlined['&.Mui-disabled'], color: 'primary.main' },
};

/** Around the picture, or what is said in its place. As tall as the picture, so the page doesn't jump, unless it is opened by hand. */
export const scenePanel = {
  minWidth: 0, minHeight: '27rem', boxSizing: 'border-box', p: '0.75rem', display: 'flex', flexDirection: 'column',
  alignItems: 'center', justifyContent: 'center', border: '1px solid', borderColor: c('pine.border'), borderRadius: '16px',
  bgcolor: c('pine.sunken'), [`@media ${OPENED_BY_HAND}`]: { minHeight: 0 },
} as const;

/** `label` says what is in the picture; `onReset` puts back what else the view has changed; `onClose` is null when the view can't be closed. */
export default function ScenePicture({ names, label, hidden = false, canvas, scene, group, onReset, onClose, children }: {
  names: SceneNames; label: string; hidden?: boolean; canvas: RefObject<HTMLCanvasElement | null>;
  scene: RefObject<SceneView | null>; group: RefObject<HTMLDivElement | null>; onReset?: () => void; onClose: (() => void) | null; children?: ReactNode;
}) {
  return (
    <Box ref={group} role="group" aria-label={names.group} tabIndex={-1} hidden={hidden}
      sx={{ width: '100%', borderRadius: '10px', '&:focus': { outline: 'none' }, '&:focus-visible': (theme) => ring(theme) }}>
      <Box component="canvas" ref={canvas} role="img" aria-label={label}
        sx={{ display: 'block', width: '100%', height: '20rem', cursor: 'grab', '&:active': { cursor: 'grabbing' } }} />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(44px, 1fr))', gap: '0.25rem', mt: '0.5rem' }}>
        {MOVES.map(([move, path, act]) => (
          <Button key={move} variant="outlined" aria-label={names[move]} title={names[move]}
            onClick={() => scene.current && act(scene.current)} sx={{ ...sceneButton, minWidth: 44, p: 0 }}>
            <Box component="svg" viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
              <path d={path} fill="none" stroke="currentColor" strokeWidth="2" />
            </Box>
          </Button>
        ))}
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', mt: '0.25rem', '& > button': { flex: '1 1 auto', px: '0.75rem' } }}>
        <Button variant="outlined" onClick={() => { scene.current?.reset(); onReset?.(); }} sx={sceneButton}>{names.reset}</Button>
        {onClose && <Button variant="outlined" onClick={onClose} sx={sceneButton}>{names.close}</Button>}
      </Box>
      {children}
    </Box>
  );
}
