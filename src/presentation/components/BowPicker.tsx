// Ten bows as picture cards, and the name and colour of the one chosen. The choice is announced politely.
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import FormLabel from '@mui/material/FormLabel';
import RadioGroup from '@mui/material/RadioGroup';
import { BOWS, bowColour, type Bow, type PresentColours } from '../../domain/print-kit/index.ts';
import { PHONE, TIGHT_PHONE, c, visuallyHidden } from './styles.ts';
import PictureCard, { pickerLegend } from './PictureCard.tsx';
import PictureColours from './PictureColours.tsx';

export default function BowPicker({
  chosen, colours, announced, onChoose,
}: { chosen: Bow; colours: PresentColours; announced: string; onChoose: (id: string) => void }) {
  return (
    <>
      <FormControl component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: 'block' }}>
        <FormLabel component="legend" id="bow-legend" sx={pickerLegend}>
          Choose a bow
        </FormLabel>
        <RadioGroup name="bow" aria-labelledby="bow-legend" value={chosen.id} onChange={(e) => onChoose(e.target.value)}
          sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '0.625rem',
            [PHONE]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
            [TIGHT_PHONE]: { gridTemplateColumns: 'minmax(0, 1fr)' } }}>
          <PictureColours red={colours.box.code} green={colours.ribbon.code}>
            {(filter) => BOWS.map((b) => (
              <PictureCard key={b.id} value={b.id} picture={b.thumbnail} filter={b.ownColour === null ? filter : undefined}>{b.label}</PictureCard>
            ))}
          </PictureColours>
        </RadioGroup>
      </FormControl>
      <Box component="p" aria-live="polite" sx={visuallyHidden}>{announced}</Box>
      <Box component="p" data-testid="your-bow" sx={{ m: '1rem 0 0', bgcolor: c('pine.sunken'), borderRadius: '10px', p: '0.75rem 1rem', fontWeight: 600, overflowWrap: 'anywhere' }}>
        {`Your bow: ${chosen.label}. Colour: ${bowColour(chosen, colours)}.`}
      </Box>
    </>
  );
}
