// The page, in three steps with one open at a time: make a maze, customise its box, and download it all.
import { useLayoutEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import GlobalStyles from '@mui/material/GlobalStyles';
import TopBar from './components/TopBar.tsx';
import { Section, Step } from './components/Fold.tsx';
import YourMaze from './components/YourMaze.tsx';
import RunMessage, { RunAnnouncer } from './components/RunMessage.tsx';
import CheckMaze from './components/CheckMaze.tsx';
import CustomiseStep from './components/CustomiseStep.tsx';
import GiftBox from './components/GiftBox.tsx';
import PrintNotes from './components/PrintNotes.tsx';
import Footer from './components/Footer.tsx';
import { useGiftBox } from './hooks/useGiftBox.ts';
import {
  DEFAULT_BASE, DEFAULT_BOW, DEFAULT_TAG, FIRST_CHOICE, baseById, bowById, tagById, type BaseId, type Bow, type ColourChoice, type Extra, type Printer, type Tag,
} from '../domain/print-kit/index.ts';
import {
  DEFAULT_KIND, DEFAULT_LABEL_STYLE, MAZE_KIND_NAMES, readLink, shortDifficultyName, whyLocked, type LabelStyle, type MazeKind,
} from '../domain/maker-session/index.ts';
import { useLinkAddress } from './hooks/useLinkAddress.ts';
import { useMazeRun } from './hooks/useMazeRun.ts';
import { useTagName } from './hooks/useTagName.ts';
import { useSteps, type Sections, type StepId } from './hooks/useSteps.ts';
import type { MazeChoice } from '../application/maker-session/index.ts';
import { BAR_HEIGHT, PHONE, PHONE_SIDE } from './components/styles.ts';

/** While a phone's Generate bar is on show, keyboard focus and in-page links scroll controls clear of it (WCAG 2.4.11). */
const ROOM_FOR_BAR = { [PHONE]: { html: { scrollPaddingBottom: `calc(${BAR_HEIGHT} + 0.75rem)` } } };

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
  const tagName = useTagName(tag);
  const [choice, setChoice] = useState<ColourChoice>(FIRST_CHOICE);
  const [baseId, setBaseId] = useState<BaseId>(DEFAULT_BASE);
  const [printer, setPrinter] = useState<Printer | null>(null);
  // The parts must fit the drawer made. Until there is one, they are for the kind of maze chosen.
  const base = baseById(baseId, run.result?.mazeKind ?? mazeKind)!; // both kinds have every base
  const released = run.result?.released ? run.result : null;
  const downloads = useGiftBox({ seed: released?.seedUsed ?? null, files: releasedFiles, bow, base, tagName, extras, colours: choice.colours, printer });
  const lockedNote = whyLocked(run);
  const steps = useSteps(lockedNote !== null);
  const { openStep, openSections } = steps;
  const barShown = openStep === 'maze' && openSections.maze === 'your-maze';

  const runMessage = useRef<HTMLDivElement>(null);
  /** How far the page was scrolled once Generate had been pressed. */
  const pressedAt = useRef<number | null>(null);
  /** Whether the Maker has started on the next maze since then. */
  const editedSince = useRef(false);
  /**
   * What the run says can be off the screen, so bring it on with the smallest move. The page has already been updated by then. The move
   * isn't animated, as the message can change height and leave an animation off target.
   */
  const showMessage = () => runMessage.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  const generate = (choice: MazeChoice) => {
    request(choice, labelStyle);
    showMessage();
    pressedAt.current = window.scrollY;
    editedSince.current = false;
  };
  const wasRunning = useRef(false);
  /** Set when a maze made opens Check your maze: what to do once it is open. */
  const onceOpen = useRef<(() => void) | null>(null);
  // A maze made opens Check your maze. Your maze stays open after a problem, to change the choice or try again, and while the Maker is
  // choosing the next maze.
  // A Maker who has scrolled since the press is reading something else, so the page isn't scrolled for them.
  useLayoutEffect(() => {
    const ended = wasRunning.current && !run.running;
    wasRunning.current = run.running;
    if (!ended || pressedAt.current === null) return; // null: only the label style was changed
    const follow = pressedAt.current === window.scrollY;
    pressedAt.current = null;
    if (released && openSections.maze !== 'check-maze' && !editedSince.current) {
      // Generate loses focus as it is off during a run, and closing Your maze hides the rest: a keyboard would lose its place.
      const { activeElement, body } = document;
      const focusLost = activeElement === body || document.getElementById('your-maze')!.contains(activeElement);
      onceOpen.current = () => {
        if (focusLost) document.querySelector<HTMLElement>('#check-maze button')!.focus({ preventScroll: true });
        if (follow) showMessage();
      };
      steps.showSection('maze', 'check-maze');
    } else if (follow) showMessage(); // it can be longer than at the press
  });
  useLayoutEffect(() => {
    onceOpen.current?.();
    onceOpen.current = null;
  }, [openSections.maze]);
  /** The next Generate uses the style, and a maze already shown is engraved in it now. */
  const chooseStyle = (style: LabelStyle) => {
    if (run.running) return; // the drawer being made has its style already
    setLabelStyle(style);
    pressedAt.current = null;
    restyle(style);
  };
  const stepFold = (step: StepId) => ({ open: openStep === step, locked: steps.isLocked(step), onToggle: () => steps.toggleStep(step) });
  const sectionFold = <S extends StepId>(step: S, id: Sections[S]) => (
    { id, open: openSections[step] === id, onToggle: () => steps.toggleSection(step, id) });
  const giftBoxNote = released && [
    ...(printer ? [printer.name] : []),
    `${MAZE_KIND_NAMES[released.mazeKind]}, ${shortDifficultyName(released.difficulty)}, seed ${released.seedUsed}`,
  ].join(' · ');
  const mazeMade = run.result && `Seed ${run.result.seedUsed}, ${run.result.mazeKind}`;
  return (
    <>
      <TopBar onShow={steps.showStep} />
      <RunAnnouncer run={run} messageHidden={openStep !== 'maze'} />
      {barShown && <GlobalStyles styles={ROOM_FOR_BAR} />}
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
        <Step id="step-maze" number={1} title="Maze" note={mazeMade} {...stepFold('maze')}>
          <YourMaze {...sectionFold('maze', 'your-maze')} link={link} mazeKind={mazeKind} onChooseKind={setMazeKind} onEdit={() => { editedSince.current = true; }} running={run.running}
            onRequest={generate} />
          <RunMessage ref={runMessage} run={run} />
          <Section title="Check your maze" note={mazeMade} {...sectionFold('maze', 'check-maze')}>
            <CheckMaze run={run} labelStyle={labelStyle} onStyle={chooseStyle} onToggleRoute={toggleRoute} drawer={drawer}
              drawerColour={choice.colours.box} />
          </Section>
        </Step>
        <CustomiseStep steps={steps} lockedNote={lockedNote} choice={choice} onChooseColours={setChoice} base={base} onChooseBase={setBaseId}
          bow={bow} onChooseBow={setBow} tag={tag} tagName={tagName} onChooseTag={setTag} />
        <Step id="step-download" number={3} title="Download" note={lockedNote ?? 'Ready'} {...stepFold('download')}>
          <Section title="Your gift box" note={giftBoxNote} {...sectionFold('download', 'gift-box')}>
            <GiftBox result={released} bow={bow} base={base} tagName={tagName} extras={extras} onChooseExtras={setExtras} colours={choice.colours}
              printer={printer} onChoosePrinter={setPrinter} drawer={drawer} sheetUrl={sheetUrl} onSave={save} downloads={downloads} />
          </Section>
          <Section title="Print notes" note="Also in the download" {...sectionFold('download', 'print-notes')}>
            <PrintNotes colours={choice.colours} tag={tagName.tag} extras={extras} />
          </Section>
        </Step>
      </Box>
      <Footer bar={barShown} />
    </>
  );
}
