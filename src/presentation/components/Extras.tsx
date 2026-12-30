// The optional parts. Each is ticked on its own, and goes into the present, the notes and the full download.
import { useId } from 'react';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import Link from '@mui/material/Link';
import { EXTRAS, PARTS_DIR, colourOf, partNote, type Extra, type PresentColours } from '../../domain/print-kit/index.ts';
import { ring } from '../theme/theme.ts';
import { partLink, small } from './FixedParts.tsx';
import Swatch from './Swatch.tsx';
import { c, hint } from './styles.ts';

/** `onChoose` gets the extras in the catalogue's order. */
export default function Extras({ chosen, colours, onChoose }: {
  chosen: readonly Extra[]; colours: PresentColours; onChoose: (extras: readonly Extra[]) => void;
}) {
  const notes = useId();
  const toggle = (extra: Extra, on: boolean) => onChoose(EXTRAS.filter((e) => (e === extra ? on : chosen.includes(e))));
  return (
    <>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {EXTRAS.map((extra) => {
          const { id, part } = extra;
          return (
            <Box component="li" key={id} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: '0.875rem', maxWidth: '100%' }}>
                <Swatch colour={colourOf(part.colour, colours)} />
                <Box component="label"
                  sx={(theme) => ({
                    display: 'inline-flex', alignItems: 'center', pr: '0.5rem', borderRadius: '8px', cursor: 'pointer',
                    fontWeight: 700, fontSize: '0.9375rem', '&:has(input:focus-visible)': ring(theme),
                  })}>
                  <Checkbox checked={chosen.includes(extra)} onChange={(_, on) => toggle(extra, on)}
                    slotProps={{ input: { 'aria-describedby': `${notes}-${id}` } }}
                    sx={{ width: 44, height: 44, color: c('pine.fieldBorder'), '&.Mui-checked': { color: 'primary.main' } }} />
                  {part.name}
                </Box>
              </Box>
              <Box component="span" id={`${notes}-${id}`} sx={small}>{partNote(part, colours)}</Box>
              <Link href={PARTS_DIR + part.file} download sx={partLink}>Download {part.name.toLowerCase()} (.stl)</Link>
            </Box>
          );
        })}
      </Box>
      <Box component="p" sx={hint}>
        With the cash cover, the print notes and the solution sheet say how to load a banknote instead of a gift card.
      </Box>
    </>
  );
}
