// Three bases as picture cards, each saying how much of the maze it shows. The choice is announced politely.
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import FormLabel from '@mui/material/FormLabel';
import RadioGroup from '@mui/material/RadioGroup';
import { basesFor, type Base, type PrintColour } from '../../domain/print-kit/index.ts';
import PictureCard, { pickerLegend } from './PictureCard.tsx';
import PictureColours, { SAMPLE_DRAWER } from './PictureColours.tsx';
import { PHONE, hint, visuallyHidden } from './styles.ts';

export default function BasePicker({ chosen, colour, announced, onChoose }: {
  chosen: Base; colour: PrintColour; announced: string; onChoose: (id: string) => void;
}) {
  return (
    <>
      <FormControl component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: 'block' }}>
        <FormLabel component="legend" id="base-legend" sx={pickerLegend}>Choose a base</FormLabel>
        <RadioGroup name="base" aria-labelledby="base-legend" value={chosen.id} onChange={(e) => onChoose(e.target.value)}
          sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.625rem', maxWidth: '48rem',
            [PHONE]: { gridTemplateColumns: '1fr', maxWidth: '15rem' } }}>
          <PictureColours red={colour.code} green={SAMPLE_DRAWER}>
            {(filter) => basesFor(chosen.boxKind).map((b) => (
              <PictureCard key={b.id} value={b.id} picture={b.picture} filter={filter} detail={b.shows}>{b.name}</PictureCard>
            ))}
          </PictureColours>
        </RadioGroup>
      </FormControl>
      <Box component="p" sx={hint}>Seen from underneath, with a sample maze.</Box>
      <Box component="p" aria-live="polite" sx={visuallyHidden}>{announced}</Box>
    </>
  );
}
