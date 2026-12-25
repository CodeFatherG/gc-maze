// Step 3: the base, the box parts, the bow and the print notes. The chosen base and bow come from the page, since step 4
// downloads them.
import { useState } from 'react';
import Box from '@mui/material/Box';
import { baseById, bowById, type Base, type BaseId, type Bow } from '../../domain/print-kit/index.ts';
import Fold from './Fold.tsx';
import FixedParts from './FixedParts.tsx';
import BasePicker from './BasePicker.tsx';
import BowPicker from './BowPicker.tsx';
import PrintNotes, { notesGrid } from './PrintNotes.tsx';
import StepHeading from './StepHeading.tsx';
import { PHONE } from './styles.ts';
import { MAZE_KIND_NAMES, NO_MIXING } from '../../domain/maker-session/index.ts';

export default function BoxStep({ base, onChooseBase, bowId, onChooseBow }: {
  base: Base; onChooseBase: (id: BaseId) => void; bowId: string; onChooseBow: (bow: Bow) => void;
}) {
  const [baseAnnounced, setBaseAnnounced] = useState('');
  const [bowAnnounced, setBowAnnounced] = useState('');
  const chooseBase = (id: string) => {
    const next = baseById(id, base.boxKind);
    if (!next) return;
    onChooseBase(next.id);
    setBaseAnnounced(`${next.name} chosen. ${next.shows}`);
  };
  const chooseBow = (next: string) => {
    const bow = bowById(next);
    if (!bow) return;
    onChooseBow(bow);
    setBowAnnounced(`${bow.label} chosen. Colour: ${bow.colour}.`);
  };
  return (
    <Box component="section" id="step-box" aria-labelledby="step-box-title"
      sx={{ mt: '3rem', scrollMarginTop: '1rem', [PHONE]: { mt: '1.5rem', scrollMarginTop: '0.5rem' } }}>
      <StepHeading id="step-box-title" n="3" sx={{ fontSize: '1.5rem', mb: '0.5rem', [PHONE]: { fontSize: '1.25rem' } }}>
        Box &amp; bow
      </StepHeading>
      <Box component="p" sx={{ m: '0 0 1.25rem', color: 'text.secondary' }}>
        The box parts are the same for every maze of the same kind. Pick the base and the bow you want.{' '}
        <strong>These are the {MAZE_KIND_NAMES[base.boxKind].toLowerCase()} bases.</strong> {NO_MIXING}
      </Box>
      <Fold id="base" title="Base" sx={{ mb: '1.5rem', [PHONE]: { mb: '1rem' } }}>
        <BasePicker chosen={base} announced={baseAnnounced} onChoose={chooseBase} />
      </Fold>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'flex-start', [PHONE]: { gap: '1rem' } }}>
        <Fold id="fixed-parts" title="Fixed parts" sx={{ flex: '1 1 22rem', maxWidth: '28rem', [PHONE]: { maxWidth: 'none' } }}>
          <FixedParts base={base} />
        </Fold>
        <Fold id="bow" title="Bow" sx={{ flex: '999 1 32rem', minWidth: 0 }}>
          <BowPicker id={bowId} announced={bowAnnounced} onChoose={chooseBow} />
        </Fold>
      </Box>
      <Fold id="print-notes" title="Print notes" sx={{ mt: '1.5rem', [PHONE]: { mt: '1rem' } }} bodySx={notesGrid}>
        <PrintNotes />
      </Fold>
    </Box>
  );
}
