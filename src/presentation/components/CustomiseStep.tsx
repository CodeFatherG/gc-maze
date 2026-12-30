// The second step: the colours, the base, the gift tag and the bow. What is chosen comes from the page, since the download holds it.
import { useState } from 'react';
import Box from '@mui/material/Box';
import {
  baseById, bowById, bowColour, coloursInBrief, tagById, type Base, type BaseId, type Bow, type ColourChoice, type Tag,
} from '../../domain/print-kit/index.ts';
import { Section, Step } from './Fold.tsx';
import ColourPicker from './ColourPicker.tsx';
import BasePicker from './BasePicker.tsx';
import BowPicker from './BowPicker.tsx';
import TagPicker from './TagPicker.tsx';
import type { Sections, Steps } from '../hooks/useSteps.ts';
import { MAZE_KIND_NAMES, NO_MIXING } from '../../domain/maker-session/index.ts';

export default function CustomiseStep({ steps, lockedNote, choice, onChooseColours, base, onChooseBase, bow, onChooseBow, tag, onChooseTag }: {
  steps: Steps; lockedNote: string | null; choice: ColourChoice; onChooseColours: (choice: ColourChoice) => void;
  base: Base; onChooseBase: (id: BaseId) => void; bow: Bow; onChooseBow: (bow: Bow) => void; tag: Tag; onChooseTag: (tag: Tag) => void;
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
  const chooseBow = (id: string) => {
    const next = bowById(id);
    if (!next) return;
    onChooseBow(next);
    setBowAnnounced(`${next.label} chosen. Colour: ${bowColour(next, colours)}.`);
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
  const fold = (id: Sections['customise']) => (
    { id, open: steps.openSections.customise === id, onToggle: () => steps.toggleSection('customise', id) });
  const picked = [coloursInBrief(colours), base.name, tag.name, bow.name];
  return (
    <Step id="step-customise" number={2} title="Customise" note={lockedNote ?? picked.join(' · ')} locked={steps.isLocked('customise')}
      open={steps.openStep === 'customise'} onToggle={() => steps.toggleStep('customise')}>
      <Section {...fold('colour')} title="Colour" note={picked[0]}>
        <ColourPicker choice={choice} onChoose={chooseColours} />
      </Section>
      <Section {...fold('base')} title="Base" note={base.name}>
        <Box component="p" sx={{ m: '0 0 1rem', color: 'text.secondary' }}>
          <strong>These are the {MAZE_KIND_NAMES[base.boxKind].toLowerCase()} bases.</strong> {NO_MIXING}
        </Box>
        <BasePicker chosen={base} colour={colours.box} announced={baseAnnounced} onChoose={chooseBase} />
      </Section>
      <Section {...fold('tag')} title="Gift tag" note={tag.name}>
        <TagPicker chosen={tag} colours={colours} announced={tagAnnounced} onChoose={chooseTag} />
      </Section>
      <Section {...fold('bow')} title="Bow" note={bow.name}>
        <BowPicker chosen={bow} colours={colours} announced={bowAnnounced} onChoose={chooseBow} />
      </Section>
    </Step>
  );
}
