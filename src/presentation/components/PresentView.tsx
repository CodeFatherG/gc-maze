// Step 4: the whole present put together in 3D, with the Maker's own drawer and the base, bow, tag and extras they picked. It needs files
// that only it and the full download use, so it waits until it is on screen, or on a phone until the Maker opens it.
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState, type ReactNode, type RefObject } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Slider from '@mui/material/Slider';
import ScenePicture, { sceneButton, scenePanel, type SceneNames } from './ScenePicture.tsx';
import { TONES, hint, label as labelStyle, message } from './styles.ts';
import { usePresentParts, type PresentFiles } from '../hooks/usePresentParts.ts';
import { useSceneCode, type SceneModule } from '../hooks/useSceneCode.ts';
import { PRESENT_LOADING, PRESENT_NOT_LOADED, PRESENT_NOT_SUPPORTED, apartName, presentName } from '../../domain/maker-session/index.ts';
import { colourOf, type Base, type Bow, type Extra, type PartColour, type PresentColours, type Tag } from '../../domain/print-kit/index.ts';
import type { PartColours, PresentScene } from '../drawer-scene.ts';

const NAMES: SceneNames = {
  group: '3D view of your present', left: 'Turn present left', right: 'Turn present right', up: 'Tilt present up',
  down: 'Tilt present down', closer: 'Zoom in on present', further: 'Zoom out from present', reset: 'Reset present view',
  close: 'Close present view',
};

/** The plastic is the same colour whether the page is light or dark. */
function coloursOf(present: PresentColours): PartColours {
  const code = (part: PartColour) => colourOf(part, present).code;
  return { box: code('box'), ribbon: code('ribbon'), white: code('white'), green: code('green'), red: code('red') };
}

/** Each of the six parts has this much of the slider to come off in. */
const ONE_PART = 20;
const ALL_APART = 6 * ONE_PART;

const slider = {
  // 44 high to press, with the ends of the track in from the edge so that the thumb stays inside.
  display: 'block', width: 'auto', mx: '0.75rem', py: '20px',
  '& .MuiSlider-thumb, & .MuiSlider-track': { transition: 'none' },
};

/** How the picture of the bow, base, tag and extras picked is coming along; 'gone' once there is no picture any more. */
type Progress = 'loading' | 'shown' | 'failed' | 'gone';

/** What that comes to on the page. A failure stays until something is shown, so an old bow never comes back in the meantime. */
interface PictureState {
  loading: boolean;
  drawn: boolean;
  failed: boolean;
}
const NO_PICTURE: PictureState = { loading: false, drawn: false, failed: false };
function after(state: PictureState, progress: Progress): PictureState {
  switch (progress) {
    case 'loading': return { ...state, loading: true };
    case 'shown': return { loading: false, drawn: true, failed: false };
    case 'failed': return { ...state, loading: false, failed: true };
    case 'gone': return NO_PICTURE;
  }
}

/** The picture, which changes its bow, base, tag, extras and colours in place, so the Maker keeps the angle they turned it to. */
function Picture({ seed, drawer, bow, base, tag, extras, colours: chosen, scenes, files, attempt, hidden, onProgress, group, onUnsupported, onClose }: {
  seed: number; drawer: ArrayBuffer; bow: Bow; base: Base; tag: Tag; extras: readonly Extra[]; colours: PresentColours; scenes: SceneModule; files: PresentFiles;
  /** Goes up by one each time the Maker asks to try again. */
  attempt: number; hidden: boolean; onProgress: (progress: Progress) => void;
  group: RefObject<HTMLDivElement | null>; onUnsupported: () => void; onClose: (() => void) | null;
}) {
  const colours = useMemo(() => coloursOf(chosen), [chosen]);
  const firstColours = useRef(colours);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<PresentScene | null>(null);
  /** What the picture is of: the last bow, base, tag and extras until the new ones are drawn. */
  const [pictured, setPictured] = useState<{ label: string; tag: Tag } | null>(null);
  /** How far the Maker has taken the present apart, on the slider. */
  const [apart, setApart] = useState(0);
  const sliderName = useId();

  useLayoutEffect(() => {
    try {
      scene.current = scenes.showPresent(canvas.current!, firstColours.current); // the canvas is always rendered
    } catch {
      onUnsupported();
    }
    return () => {
      scene.current?.dispose();
      scene.current = null;
      onProgress('gone');
    };
  }, [scenes, onUnsupported, onProgress]);
  useLayoutEffect(() => scene.current?.recolour(colours), [colours]);
  useLayoutEffect(() => scene.current?.takeApart(apart / ALL_APART), [apart]);

  useEffect(() => {
    if (!scene.current) return; // no 3D here, so its files would be downloaded for nothing
    let wanted = true; // until another bow, base, tag or extra is picked, or the picture goes
    const put = async () => {
      const parts = await files.get(drawer, bow, base, tag, extras);
      if (!wanted || !scene.current) return;
      try {
        if (!(await scene.current.setParts(parts))) return;
      } catch (error) {
        files.forget(bow, base, tag, extras);
        throw error;
      }
      setPictured({ label: presentName(seed, bow, base, tag, extras), tag }); // it is drawn, even if another has been picked since
      if (wanted) onProgress('shown');
    };
    onProgress('loading');
    put().catch(() => {
      if (wanted) onProgress('failed');
    });
    return () => {
      wanted = false;
    };
  }, [seed, drawer, bow, base, tag, extras, files, attempt, onProgress]);

  return (
    <ScenePicture names={NAMES} label={pictured?.label ?? ''} hidden={hidden} canvas={canvas} scene={scene}
      group={group} onReset={() => setApart(0)} onClose={onClose}>
      <Box id={sliderName} sx={{ ...labelStyle, m: '0.75rem 0 0' }}>Take present apart</Box>
      <Slider value={apart} max={ALL_APART} shiftStep={ONE_PART} onChange={(_, value) => setApart(value)}
        aria-labelledby={sliderName} getAriaValueText={(value) => apartName(value / ALL_APART, pictured?.tag ?? tag)} sx={slider} />
    </ScenePicture>
  );
}

/** drawer: the released drawer's file, or null while there is none; there is then nothing to show. */
export default function PresentView({ seed, drawer, bow, base, tag, extras, colours }: {
  seed: number; drawer: ArrayBuffer | null; bow: Bow; base: Base; tag: Tag; extras: readonly Extra[]; colours: PresentColours;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  const [{ loading, drawn, failed }, onProgress] = useReducer(after, NO_PICTURE);
  const [attempt, setAttempt] = useState(0);
  /** The Maker asked to try again. The button stays until the picture takes its place, so the focus has somewhere to be. */
  const [again, setAgain] = useState(false);
  const files = usePresentParts();
  const pictureShown = drawn && !failed;
  const { byHand, opened, code, opener, group, show, close, onUnsupported, followFocus } = useSceneCode(onScreen ? drawer : null, pictureShown);
  const progressed = useCallback((progress: Progress) => {
    if (progress === 'shown') {
      followFocus();
      setAgain(false);
    }
    onProgress(progress);
  }, [followFocus]);

  // Once a drawer's present has been on screen it stays, so it is ready again when the Maker comes back from picking a bow.
  useEffect(() => {
    if (!drawer) return;
    const watcher = new IntersectionObserver((seen) => {
      if (!seen.some(({ isIntersecting }) => isIntersecting)) return;
      watcher.disconnect();
      setOnScreen(true);
    });
    watcher.observe(panel.current!); // rendered whenever there is a drawer
    return () => {
      watcher.disconnect();
      setOnScreen(false);
    };
  }, [drawer]);

  if (!drawer) return null;
  const wanted = opened && (byHand || onScreen);
  const loadAgain = failed || (!byHand && (code.is === 'not-loaded' || (again && code.is !== 'not-supported')));
  const tryAgain = () => {
    setAgain(true);
    if (failed) setAttempt((n) => n + 1);
    else show();
  };
  let told: ReactNode = null;
  if (code.is === 'not-supported') told = <Box component="p" sx={{ ...message, ...TONES.notice }}>{PRESENT_NOT_SUPPORTED}</Box>;
  else if (code.is === 'loading' || loading) told = <Box component="p" sx={hint}>{PRESENT_LOADING}</Box>;
  else if (code.is === 'not-loaded' || failed) told = <Box component="p" sx={{ ...message, ...TONES.problem }}>{PRESENT_NOT_LOADED}</Box>;

  return (
    <Box ref={panel} sx={{ ...scenePanel, flex: '1 1 22rem' }}>
      {wanted && code.is === 'ready' && (
        <Picture seed={seed} drawer={drawer} bow={bow} base={base} tag={tag} extras={extras} colours={colours} scenes={code.scenes} files={files} attempt={attempt}
          hidden={!pictureShown} onProgress={progressed} group={group} onUnsupported={onUnsupported} onClose={byHand ? close : null} />
      )}
      {!(wanted && pictureShown) && (byHand || loadAgain) && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.5rem' }}>
          <Button ref={opener} variant="outlined" onClick={loadAgain ? tryAgain : show} sx={sceneButton}>
            {loadAgain ? 'Load present again' : 'View present in 3D'}
          </Button>
          {byHand && failed && <Button variant="outlined" onClick={close} sx={sceneButton}>{NAMES.close}</Button>}
        </Box>
      )}
      <Box aria-live="polite" sx={{ '& > p': { mt: '0.75rem' } }}>{told}</Box>
    </Box>
  );
}
