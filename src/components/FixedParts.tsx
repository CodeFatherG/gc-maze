// The five box parts, the same for every maze.
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { FIXED_PARTS, PARTS_DIR, partNote } from '../print-kit/print-kit.ts';
import { c, hint } from './styles.ts';

export const partLink = { display: 'inline-flex', alignItems: 'center', minHeight: 44, fontWeight: 700, fontSize: '0.9375rem' };
export const small = { display: 'block', fontSize: '0.8125rem', color: 'text.secondary' };

export default function FixedParts() {
  return (
    <>
      <Box component="p" sx={{ ...hint, mt: 0 }}>
        These are the same for every maze. Print them once; a new maze needs only a new drawer.
      </Box>
      <Box component="ul" sx={{ listStyle: 'none', m: '0.75rem 0 0', p: 0 }}>
        {FIXED_PARTS.map((part) => ({ ...part, note: partNote(part) })).map(({ colour, file, name, note }) => (
          <Box component="li" key={file}
            sx={{ display: 'flex', alignItems: 'center', gap: '0.875rem', py: '0.5rem', borderTop: '1px solid', borderColor: c('pine.border') }}>
            <Box component="span" aria-hidden="true"
              sx={{ width: 14, height: 14, borderRadius: '4px', flex: 'none', bgcolor: colour === 'green' ? 'primary.main' : c('pine.ribbon') }} />
            <Box component="span" sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <Link href={PARTS_DIR + file} download sx={partLink}>{name}</Link>
              <Box component="span" sx={small}>{note}</Box>
            </Box>
          </Box>
        ))}
      </Box>
    </>
  );
}
