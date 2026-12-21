// Step 3: the box parts, the bow and the print notes. The bow choice lives here so it survives a resize.
import { useState } from 'react';
import Box from '@mui/material/Box';
import { DEFAULT_BOW, bowByLetter } from '../../site/print-kit/print-kit.js';
import Fold from './Fold.jsx';
import FixedParts from './FixedParts.jsx';
import BowPicker from './BowPicker.jsx';
import PrintNotes, { notesGrid } from './PrintNotes.jsx';
import StepHeading from './StepHeading.jsx';
import { PHONE } from './styles.js';

export default function BoxStep() {
  const [letter, setLetter] = useState(DEFAULT_BOW);
  const [announced, setAnnounced] = useState('');
  const choose = (next) => {
    const bow = bowByLetter(next);
    if (!bow) return;
    setLetter(next);
    setAnnounced(`${bow.label} chosen. Colour: ${bow.colour}.`);
  };
  return (
    <Box component="section" id="step-box" aria-labelledby="step-box-title"
      sx={{ mt: '3rem', scrollMarginTop: '1rem', [PHONE]: { mt: '1.5rem', scrollMarginTop: '0.5rem' } }}>
      <StepHeading id="step-box-title" n="3" sx={{ fontSize: '1.5rem', mb: '0.5rem', [PHONE]: { fontSize: '1.25rem' } }}>
        Box &amp; bow
      </StepHeading>
      <Box component="p" sx={{ m: '0 0 1.25rem', color: 'text.secondary' }}>
        The box parts are the same for every maze. Pick the bow you want on top.
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'flex-start', [PHONE]: { gap: '1rem' } }}>
        <Fold id="fixed-parts" title="Fixed parts" sx={{ flex: '1 1 22rem', maxWidth: '28rem', [PHONE]: { maxWidth: 'none' } }}>
          <FixedParts />
        </Fold>
        <Fold id="bow" title="Bow" sx={{ flex: '999 1 32rem', minWidth: 0 }}>
          <BowPicker letter={letter} announced={announced} onChoose={choose} />
        </Fold>
      </Box>
      <Fold id="print-notes" title="Print notes" sx={{ mt: '1.5rem', [PHONE]: { mt: '1rem' } }} bodySx={notesGrid}>
        <PrintNotes />
      </Fold>
    </Box>
  );
}
