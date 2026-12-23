// Ten bows as picture cards; the panel offers only the chosen bow's files. The choice is announced politely.
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import FormControl from '@mui/material/FormControl';
import FormLabel from '@mui/material/FormLabel';
import RadioGroup from '@mui/material/RadioGroup';
import { BOWS, NO_BRIM, PARTS_DIR, bowByLetter, needsBrim } from '../../domain/print-kit/index.ts';
import { PHONE, c, visuallyHidden } from './styles.ts';
import PictureCard, { pickerLegend } from './PictureCard.tsx';
import { partLink, small } from './FixedParts.tsx';

export default function BowPicker({
  letter, announced, onChoose,
}: { letter: string; announced: string; onChoose: (letter: string) => void }) {
  const bow = bowByLetter(letter);
  if (!bow) return null; // the letter always comes from the catalogue (BoxStep checks every choice)
  return (
    <>
      <FormControl component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: 'block' }}>
        <FormLabel component="legend" id="bow-legend" sx={pickerLegend}>
          Choose a bow
        </FormLabel>
        <RadioGroup name="bow" aria-labelledby="bow-legend" value={letter} onChange={(e) => onChoose(e.target.value)}
          sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '0.625rem',
            [PHONE]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' } }}>
          {BOWS.map((b) => (
            <PictureCard key={b.letter} value={b.letter} picture={b.thumbnail}>{b.label}</PictureCard>
          ))}
        </RadioGroup>
      </FormControl>
      <Box component="p" aria-live="polite" sx={visuallyHidden}>{announced}</Box>
      <Box data-testid="bow-files" sx={{ mt: '1rem', bgcolor: c('pine.sunken'), borderRadius: '10px', p: '0.75rem 1rem' }}>
        <Box component="p" sx={{ fontWeight: 600, m: '0 0 0.25rem' }}>{`Your bow: ${bow.label}. Colour: ${bow.colour}.`}</Box>
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {bow.files.map(({ file, colour, what }) => (
            <li key={file}>
              <Link href={PARTS_DIR + file} download={file} sx={partLink}>{`${what} (${colour})`}</Link>
              <Box component="span" sx={small}>{file}</Box>
            </li>
          ))}
        </Box>
        <Box component="ul" data-testid="bow-notes"
          sx={{ color: c('pine.bowWarning'), fontWeight: 600, pl: '1.2rem', m: '0.5rem 0 0', '&:empty': { display: 'none' } }}>
          {/* Not a warning: plain text, so it doesn't read like one. */}
          {!needsBrim(bow) && <Box component="li" sx={{ color: 'text.secondary', fontWeight: 400 }}>{NO_BRIM}</Box>}
          {bow.notes.map((n) => <li key={n}>{n}</li>)}
        </Box>
      </Box>
    </>
  );
}
