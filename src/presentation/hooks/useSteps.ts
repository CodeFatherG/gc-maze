// Which step of the page is open, and which section of each step: one at a time, or none. A step comes back to the section it was left at.
import { useState } from 'react';

/** The page's steps, each with its sections, in order. */
export interface Sections {
  maze: 'your-maze' | 'check-maze';
  customise: 'colour' | 'base' | 'tag' | 'bow';
  download: 'gift-box' | 'print-notes';
}
export type StepId = keyof Sections;
type OpenSections = { readonly [S in StepId]: Sections[S] | null };

const FIRST: OpenSections = { maze: 'your-maze', customise: 'colour', download: 'gift-box' };

export interface Steps {
  /** Never a locked one. */
  readonly openStep: StepId | null;
  /** The open section of each step, whether or not the step itself is open. */
  readonly openSections: OpenSections;
  readonly isLocked: (step: StepId) => boolean;
  readonly toggleStep: (step: StepId) => void;
  /** Open this step, unless it is locked. One that is open stays open. */
  readonly showStep: (step: StepId) => void;
  readonly toggleSection: <S extends StepId>(step: S, section: Sections[S]) => void;
  /** Open this section of its step. The step itself stays as it is. */
  readonly showSection: <S extends StepId>(step: S, section: Sections[S]) => void;
}

/** `locked`: only the first step can be opened. */
export function useSteps(locked: boolean): Steps {
  const [chosen, setChosen] = useState<StepId | null>('maze');
  const [openSections, setOpenSections] = useState(FIRST);
  const isLocked = (step: StepId) => locked && step !== 'maze';
  const openStep = chosen !== null && isLocked(chosen) ? null : chosen;
  return {
    openStep,
    openSections,
    isLocked,
    toggleStep: (step) => { if (!isLocked(step)) setChosen(openStep === step ? null : step); },
    showStep: (step) => { if (!isLocked(step)) setChosen(step); },
    toggleSection: (step, section) => setOpenSections((open) => ({ ...open, [step]: open[step] === section ? null : section })),
    showSection: (step, section) => setOpenSections((open) => ({ ...open, [step]: section })),
  };
}
