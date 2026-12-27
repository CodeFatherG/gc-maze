// Ten bows as picture cards; the panel offers only the chosen bow's files. The choice is announced politely.
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import FormControl from '@mui/material/FormControl';
import FormLabel from '@mui/material/FormLabel';
import RadioGroup from '@mui/material/RadioGroup';
import { BOWS, PARTS_DIR, bowById, bowColour, colourOf, type PresentColours } from '../../domain/print-kit/index.ts';
import { PHONE, TIGHT_PHONE, c, visuallyHidden } from './styles.ts';
import PictureCard, { pickerLegend } from './PictureCard.tsx';
import PictureColours from './PictureColours.tsx';
import { partLink, small } from './FixedParts.tsx';

export default function BowPicker({
  id, colours, announced, onChoose,
}: { id: string; colours: PresentColours; announced: string; onChoose: (id: string) => void }) {
  const bow = bowById(id);
  if (!bow) return null; // the id always comes from the catalogue (BoxStep checks every choice)
  return (
    <>
      <FormControl component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: 'block' }}>
        <FormLabel component="legend" id="bow-legend" sx={pickerLegend}>
          Choose a bow
        </FormLabel>
        <RadioGroup name="bow" aria-labelledby="bow-legend" value={id} onChange={(e) => onChoose(e.target.value)}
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
      <Box data-testid="bow-files" sx={{ mt: '1rem', bgcolor: c('pine.sunken'), borderRadius: '10px', p: '0.75rem 1rem' }}>
        <Box component="p" sx={{ fontWeight: 600, m: '0 0 0.25rem', overflowWrap: 'anywhere' }}>{`Your bow: ${bow.label}. Colour: ${bowColour(bow, colours)}.`}</Box>
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {bow.files.map(({ file, colour, what }) => (
            <li key={file}>
              <Link href={PARTS_DIR + file} download={file} sx={partLink}>{`${what}, ${colourOf(colour, colours).name}`}</Link>
              <Box component="span" sx={small}>{file}</Box>
            </li>
          ))}
        </Box>
      </Box>
    </>
  );
}
