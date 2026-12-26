// The four box parts, with the chosen base; the same for every maze of a kind.
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { PARTS_DIR, boxParts, type Base } from '../../domain/print-kit/index.ts';
import { NO_MIXING } from '../../domain/maker-session/index.ts';
import { c, hint } from './styles.ts';

export const partLink = { display: 'inline-flex', alignItems: 'center', minHeight: 44, fontWeight: 700, fontSize: '0.9375rem' };
export const small = { display: 'block', fontSize: '0.8125rem', color: 'text.secondary' };

export default function FixedParts({ base }: { base: Base }) {
  return (
    <>
      <Box component="p" sx={{ ...hint, mt: 0 }}>
        Print these once. A new maze of the same kind needs only a new drawer. {NO_MIXING}
      </Box>
      <Box component="ul" sx={{ listStyle: 'none', m: '0.75rem 0 0', p: 0 }}>
        {boxParts(base).map((part) => (
          <Box component="li" key={part.file}
            sx={{ display: 'flex', alignItems: 'center', gap: '0.875rem', py: '0.5rem', borderTop: '1px solid', borderColor: c('pine.border') }}>
            <Box component="span" aria-hidden="true"
              sx={{ width: 14, height: 14, borderRadius: '4px', flex: 'none', bgcolor: part.colour === 'green' ? 'primary.main' : c('pine.ribbon') }} />
            <Box component="span" sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <Link href={PARTS_DIR + part.file} download sx={partLink}>{part.name}</Link>
              <Box component="span" sx={small}>{part.what}</Box>
            </Box>
          </Box>
        ))}
      </Box>
    </>
  );
}
