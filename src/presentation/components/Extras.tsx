// The optional parts. Each is ticked on its own, and goes into the present, the notes and the full download. Its name downloads it
// alone, ticked or not.
import { useId } from 'react';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import Link from '@mui/material/Link';
import { EXTRAS, PARTS_DIR, colourOf, partNote, type Extra, type PresentColours } from '../../domain/print-kit/index.ts';
import { ring } from '../theme/theme.ts';
import Swatch from './Swatch.tsx';
import { c, hint, partLink, small, smallHeading } from './styles.ts';

/** `onChoose` gets the extras in the catalogue's order. */
export default function Extras({ chosen, colours, onChoose }: {
  chosen: readonly Extra[]; colours: PresentColours; onChoose: (extras: readonly Extra[]) => void;
}) {
  const ids = useId();
  const toggle = (extra: Extra, on: boolean) => onChoose(EXTRAS.filter((e) => (e === extra ? on : chosen.includes(e))));
  return (
    <Box role="group" aria-labelledby={`${ids}-title`} sx={{ mt: '1.25rem' }}>
      <Box component="h4" id={`${ids}-title`} sx={smallHeading}>Extras</Box>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {EXTRAS.map((extra) => {
          const { id, part } = extra;
          return (
            <Box component="li" key={id} sx={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Box component="label" sx={(theme) => ({ flex: 'none', borderRadius: '8px', cursor: 'pointer', '&:has(input:focus-visible)': ring(theme) })}>
                <Checkbox checked={chosen.includes(extra)} onChange={(_, on) => toggle(extra, on)}
                  slotProps={{ input: { 'aria-labelledby': `${ids}-${id}-name`, 'aria-describedby': `${ids}-${id}-note` } }}
                  sx={{ width: 44, height: 44, color: c('pine.fieldBorder'), '&.Mui-checked': { color: 'primary.main' } }} />
              </Box>
              <Swatch colour={colourOf(part.colour, colours)} />
              <Box component="span" sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', ml: '0.375rem' }}>
                <Link id={`${ids}-${id}-name`} href={PARTS_DIR + part.file} download sx={partLink}>{part.name}</Link>
                <Box component="span" id={`${ids}-${id}-note`} sx={small}>{partNote(part, colours)}</Box>
              </Box>
            </Box>
          );
        })}
      </Box>
      <Box component="p" sx={hint}>
        With the cash cover, the print notes and the solution sheet say how to load a banknote instead of a gift card.
      </Box>
    </Box>
  );
}
