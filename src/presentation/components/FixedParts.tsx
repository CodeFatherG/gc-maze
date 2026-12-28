// The five box parts, with the chosen base, and the chosen tag or the disc; the same for every maze of a kind.
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { PARTS_DIR, boxParts, colourOf, partNote, type Base, type PresentColours, type Tag } from '../../domain/print-kit/index.ts';
import { NO_MIXING } from '../../domain/maker-session/index.ts';
import Swatch from './Swatch.tsx';
import { c, hint } from './styles.ts';

// A colour's code or a file's name is too long for a small phone with large text, so it may break anywhere.
export const partLink = { overflowWrap: 'anywhere', display: 'inline-flex', alignItems: 'center', minHeight: 44, fontWeight: 700, fontSize: '0.9375rem' };
export const small = { display: 'block', overflowWrap: 'anywhere', fontSize: '0.8125rem', color: 'text.secondary' };

export default function FixedParts({ base, tag, colours }: { base: Base; tag: Tag; colours: PresentColours }) {
  return (
    <>
      <Box component="p" sx={{ ...hint, mt: 0 }}>
        Print these once. A new maze of the same kind needs only a new drawer. {NO_MIXING}
      </Box>
      <Box component="ul" sx={{ listStyle: 'none', m: '0.75rem 0 0', p: 0 }}>
        {boxParts(base, tag).map((part) => (
          <Box component="li" key={part.file}
            sx={{ display: 'flex', alignItems: 'center', gap: '0.875rem', py: '0.5rem', borderTop: '1px solid', borderColor: c('pine.border') }}>
            <Swatch colour={colourOf(part.colour, colours)} />
            <Box component="span" sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <Link href={PARTS_DIR + part.file} download sx={partLink}>{part.name}</Link>
              <Box component="span" sx={small}>{partNote(part, colours)}</Box>
            </Box>
          </Box>
        ))}
      </Box>
    </>
  );
}
