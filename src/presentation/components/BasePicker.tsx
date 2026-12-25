// Three bases as picture cards, each saying how much of the maze it shows. The choice is announced politely.
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import FormLabel from '@mui/material/FormLabel';
import RadioGroup from '@mui/material/RadioGroup';
import { basesFor, type Base } from '../../domain/print-kit/index.ts';
import PictureCard, { pickerLegend } from './PictureCard.tsx';
import { PHONE, hint, visuallyHidden } from './styles.ts';

export default function BasePicker({ chosen, announced, onChoose }: {
  chosen: Base; announced: string; onChoose: (id: string) => void;
}) {
  return (
    <>
      <FormControl component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: 'block' }}>
        <FormLabel component="legend" id="base-legend" sx={pickerLegend}>Choose a base</FormLabel>
        <RadioGroup name="base" aria-labelledby="base-legend" value={chosen.id} onChange={(e) => onChoose(e.target.value)}
          sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.625rem', maxWidth: '48rem',
            [PHONE]: { gridTemplateColumns: '1fr', maxWidth: '15rem' } }}>
          {basesFor(chosen.boxKind).map((b) => (
            <PictureCard key={b.id} value={b.id} picture={b.picture} detail={b.shows}>{b.name}</PictureCard>
          ))}
        </RadioGroup>
      </FormControl>
      <Box component="p" sx={hint}>Seen from underneath, with a sample maze.</Box>
      <Box component="p" aria-live="polite" sx={visuallyHidden}>{announced}</Box>
    </>
  );
}
