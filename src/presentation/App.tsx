// The gift box page in four steps.
import { useRef, useState } from 'react';
import Box from '@mui/material/Box';
import TopBar from './components/TopBar.tsx';
import MazeStep from './components/MazeStep.tsx';
import CheckStep from './components/CheckStep.tsx';
import BoxStep from './components/BoxStep.tsx';
import DownloadStep from './components/DownloadStep.tsx';
import Footer from './components/Footer.tsx';
import { useGiftBox } from './hooks/useGiftBox.ts';
import {
  DEFAULT_BASE, DEFAULT_BOW, DEFAULT_TAG, FIRST_CHOICE, baseById, bowById, tagById, type BaseId, type Bow, type ColourChoice, type Extra, type Printer, type Tag,
} from '../domain/print-kit/index.ts';
import { DEFAULT_KIND, DEFAULT_LABEL_STYLE, readLink, type LabelStyle, type MazeKind } from '../domain/maker-session/index.ts';
import { useLinkAddress } from './hooks/useLinkAddress.ts';
import { useMazeRun } from './hooks/useMazeRun.ts';
import type { MazeChoice } from '../application/maker-session/index.ts';
import { PHONE, PHONE_QUERY, PHONE_SIDE } from './components/styles.ts';

export default function App() {
  const [extras, setExtras] = useState<readonly Extra[]>([]);
  const [run, request, restyle, save, sheetUrl, toggleRoute, releasedFiles, drawer] = useMazeRun(extras);
  const [link] = useState(() => readLink(location.search)); // read once, before a maze made here changes the address
  useLinkAddress(run.result, link);
  const [labelStyle, setLabelStyle] = useState<LabelStyle>(link.kind === 'maze' ? link.labelStyle : DEFAULT_LABEL_STYLE);
  /** What the next Generate makes. */
  const [mazeKind, setMazeKind] = useState<MazeKind>(link.kind === 'maze' ? link.mazeKind : DEFAULT_KIND);
  const [bow, setBow] = useState<Bow>(() => bowById(DEFAULT_BOW)!); // the default is in the catalogue
  const [tag, setTag] = useState<Tag>(() => tagById(DEFAULT_TAG)!); // and so is this one
  const [choice, setChoice] = useState<ColourChoice>(FIRST_CHOICE);
  const [baseId, setBaseId] = useState<BaseId>(DEFAULT_BASE);
  const [printer, setPrinter] = useState<Printer | null>(null);
  // The parts must fit the drawer made. Until there is one, they are for the kind of maze chosen in step 1.
  const base = baseById(baseId, run.result?.mazeKind ?? mazeKind)!; // both kinds have every base
  const released = run.result?.released ? run.result : null;
  const downloads = useGiftBox({ seed: released?.seedUsed ?? null, files: releasedFiles, bow, base, tag, extras, colours: choice.colours, printer });
  const checkStep = useRef<HTMLDivElement>(null);
  /**
   * On a phone, Generate can be pressed far from step 2, so bring step 2 on screen at the press. The page has already
   * been updated by then. The move isn't animated: step 2 can change height during a run and leave an animation off target.
   */
  const generate = (choice: MazeChoice) => {
    request(choice, labelStyle);
    if (window.matchMedia(PHONE_QUERY).matches) checkStep.current?.scrollIntoView();
  };
  /** The next Generate uses the style, and a maze already shown is engraved in it now. */
  const chooseStyle = (style: LabelStyle) => {
    if (run.running) return; // the drawer being made has its style already
    setLabelStyle(style);
    restyle(style);
  };
  return (
    <>
      <TopBar />
      <Box component="main" sx={{ maxWidth: '75rem', mx: 'auto', p: '2.5rem 2rem 2rem',
        [PHONE]: { p: `1.25rem ${PHONE_SIDE}` } }}>
        <Box sx={{ mb: '2rem', [PHONE]: { mb: '1rem' } }}>
          <Box component="h1" sx={{ m: 0, fontSize: '2.25rem', lineHeight: 1.15, letterSpacing: '-0.01em', fontWeight: 700,
            [PHONE]: { fontSize: '1.75rem' } }}>
            Hide a gift card behind a maze
          </Box>
          <Box component="p" sx={{ m: '0.625rem 0 0', fontSize: '1.0625rem', color: 'text.secondary', maxWidth: '42.5rem',
            lineHeight: 1.5, [PHONE]: { fontSize: '0.9375rem' } }}>
            Pick a difficulty or a seed, and the site makes the maze and checks its drawer fits. The box and bow are the same every time, so a
            new maze of the same kind needs only a new drawer.
          </Box>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'flex-start', [PHONE]: { gap: '1rem' } }}>
          <MazeStep link={link} mazeKind={mazeKind} onChooseKind={setMazeKind} running={run.running} onRequest={generate} />
          <CheckStep ref={checkStep} run={run} labelStyle={labelStyle} onStyle={chooseStyle} onToggleRoute={toggleRoute}
            drawer={drawer} drawerColour={choice.colours.box} />
        </Box>
        <BoxStep choice={choice} onChooseColours={setChoice} base={base} onChooseBase={setBaseId} bowId={bow.id} onChooseBow={setBow}
          tag={tag} onChooseTag={setTag} extras={extras} />
        <DownloadStep run={run} bow={bow} base={base} tag={tag} extras={extras} onChooseExtras={setExtras} colours={choice.colours}
          printer={printer} onChoosePrinter={setPrinter} drawer={drawer} sheetUrl={sheetUrl} onSave={save} downloads={downloads} />
      </Box>
      <Footer />
    </>
  );
}
