// Ten bows as picture cards; the panel offers only the chosen bow's files. The choice is announced politely.
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import FormControl from '@mui/material/FormControl';
import FormLabel from '@mui/material/FormLabel';
import RadioGroup from '@mui/material/RadioGroup';
import Radio from '@mui/material/Radio';
import { BOWS, NO_BRIM, PARTS_DIR, bowByLetter, needsBrim } from '../../domain/print-kit/print-kit.ts';
import { ring } from '../theme/theme.ts';
import { PHONE, c, visuallyHidden } from './styles.ts';
import { partLink, small } from './FixedParts.tsx';

export default function BowPicker({
  letter, announced, onChoose,
}: { letter: string; announced: string; onChoose: (letter: string) => void }) {
  const bow = bowByLetter(letter);
  if (!bow) return null; // the letter always comes from the catalogue (BoxStep checks every choice)
  return (
    <>
      <FormControl component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: 'block' }}>
        <FormLabel component="legend" id="bow-legend"
          sx={{ fontWeight: 600, mb: '0.75rem', p: 0, color: 'text.primary', fontSize: '1rem', lineHeight: 1.45,
            '&.Mui-focused': { color: 'text.primary' } }}>
          Choose a bow
        </FormLabel>
        <RadioGroup name="bow" aria-labelledby="bow-legend" value={letter} onChange={(e) => onChoose(e.target.value)}
          sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '0.625rem',
            [PHONE]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' } }}>
          {BOWS.map((b) => (
            <Box component="label" key={b.letter}
              sx={(theme) => ({
                display: 'flex', flexDirection: 'column', gap: '0.375rem', p: '0.5rem', border: '2px solid',
                borderColor: theme.vars.palette.pine.border, borderRadius: '12px', bgcolor: 'background.paper',
                cursor: 'pointer', fontSize: '0.8125rem', fontWeight: 600,
                '&:has(input:checked)': { borderColor: theme.vars.palette.pine.chosenBow },
                '&:has(input:focus-visible)': { ...ring(theme), outlineColor: theme.vars.palette.pine.bowFocusRing },
              })}>
              <Box component="img" src={b.thumbnail} alt="" width={240} height={184} decoding="async"
                sx={{ width: '100%', height: 'auto', borderRadius: '8px', bgcolor: c('pine.sunken') }} />
              <Box component="span" sx={{ display: 'flex', gap: '0.25rem', alignItems: 'center', lineHeight: 1.2 }}>
                <Radio value={b.letter} size="small"
                  sx={{ p: '2px', color: c('pine.fieldBorder'), '&.Mui-checked': { color: 'primary.main' } }} />
                {` ${b.label}`}
              </Box>
            </Box>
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
