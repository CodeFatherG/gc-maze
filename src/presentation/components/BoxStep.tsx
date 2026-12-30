// Step 3: the colours, the base, the box parts, the extras, the bow, the gift tag and the print notes. What is chosen comes from the
// page, since step 4 downloads it.
import { useState } from 'react';
import Box from '@mui/material/Box';
import { baseById, bowById, bowColour, tagById, type Base, type BaseId, type Bow, type ColourChoice, type Extra, type Tag } from '../../domain/print-kit/index.ts';
import Fold from './Fold.tsx';
import FixedParts from './FixedParts.tsx';
import Extras from './Extras.tsx';
import ColourPicker from './ColourPicker.tsx';
import BasePicker from './BasePicker.tsx';
import BowPicker from './BowPicker.tsx';
import TagPicker from './TagPicker.tsx';
import PrintNotes, { notesGrid } from './PrintNotes.tsx';
import StepHeading from './StepHeading.tsx';
import { PHONE } from './styles.ts';
import { MAZE_KIND_NAMES, NO_MIXING } from '../../domain/maker-session/index.ts';

export default function BoxStep({ choice, onChooseColours, base, onChooseBase, bowId, onChooseBow, tag, onChooseTag, extras, onChooseExtras }: {
  choice: ColourChoice; onChooseColours: (choice: ColourChoice) => void;
  base: Base; onChooseBase: (id: BaseId) => void; bowId: string; onChooseBow: (bow: Bow) => void;
  tag: Tag; onChooseTag: (tag: Tag) => void; extras: readonly Extra[]; onChooseExtras: (extras: readonly Extra[]) => void;
}) {
  const { colours } = choice;
  const [baseAnnounced, setBaseAnnounced] = useState('');
  const [bowAnnounced, setBowAnnounced] = useState('');
  const [tagAnnounced, setTagAnnounced] = useState('');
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
    setBowAnnounced(`${bow.label} chosen. Colour: ${bowColour(bow, colours)}.`);
  };
  const chooseTag = (id: string) => {
    const next = tagById(id);
    if (!next) return;
    onChooseTag(next);
    setTagAnnounced(`${next.name} chosen. ${next.detail}`);
  };
  const chooseColours = (next: ColourChoice) => {
    onChooseColours(next);
    setBowAnnounced(''); // it may name a colour the bow no longer has
  };
  return (
    <Box component="section" id="step-box" aria-labelledby="step-box-title"
      sx={{ mt: '3rem', scrollMarginTop: '1rem', [PHONE]: { mt: '1.5rem', scrollMarginTop: '0.5rem' } }}>
      <StepHeading id="step-box-title" n="3" sx={{ fontSize: '1.5rem', mb: '0.5rem', [PHONE]: { fontSize: '1.25rem' } }}>
        Box &amp; bow
      </StepHeading>
      <Box component="p" sx={{ m: '0 0 1.25rem', color: 'text.secondary' }}>
        The box parts are the same for every maze of the same kind. Pick the colours, the base and the bow you want, and a gift tag
        if you like.{' '}
        <strong>These are the {MAZE_KIND_NAMES[base.boxKind].toLowerCase()} bases.</strong> {NO_MIXING}
      </Box>
      <Fold id="colours" title="Colours" sx={{ mb: '1.5rem', [PHONE]: { mb: '1rem' } }}>
        <ColourPicker choice={choice} onChoose={chooseColours} />
      </Fold>
      <Fold id="base" title="Base" sx={{ mb: '1.5rem', [PHONE]: { mb: '1rem' } }}>
        <BasePicker chosen={base} colour={colours.box} announced={baseAnnounced} onChoose={chooseBase} />
      </Fold>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'flex-start', [PHONE]: { gap: '1rem' } }}>
        <Box sx={{ flex: '1 1 22rem', maxWidth: '28rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', [PHONE]: { maxWidth: 'none', gap: '1rem' } }}>
          <Fold id="fixed-parts" title="Fixed parts">
            <FixedParts base={base} tag={tag} colours={colours} />
          </Fold>
          <Fold id="extras" title="Extras">
            <Extras chosen={extras} colours={colours} onChoose={onChooseExtras} />
          </Fold>
        </Box>
        <Fold id="bow" title="Bow" sx={{ flex: '999 1 32rem', minWidth: 0 }}>
          <BowPicker id={bowId} colours={colours} announced={bowAnnounced} onChoose={chooseBow} />
        </Fold>
      </Box>
      <Fold id="tag" title="Gift tag" sx={{ mt: '1.5rem', [PHONE]: { mt: '1rem' } }}>
        <TagPicker chosen={tag} colours={colours} announced={tagAnnounced} onChoose={chooseTag} />
      </Fold>
      <Fold id="print-notes" title="Print notes" sx={{ mt: '1.5rem', [PHONE]: { mt: '1rem' } }} bodySx={notesGrid}>
        <PrintNotes colours={colours} tag={tag} extras={extras} />
      </Fold>
    </Box>
  );
}
