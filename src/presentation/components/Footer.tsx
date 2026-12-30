// The foot of the page: who to credit and the licence. Always there, as a file downloaded on its own comes without them.
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { LICENCE } from '../../domain/print-kit/index.ts';
import { BAR_HEIGHT, PHONE, PHONE_SIDE, c } from './styles.ts';

/** `bar`: a phone's Generate bar is on show, so keep the last line clear of it. */
export default function Footer({ bar }: { bar: boolean }) {
  return (
    <Box component="footer" sx={{ maxWidth: '75rem', mx: 'auto', p: '0 2rem 2.5rem', fontSize: '0.875rem', lineHeight: 1.5,
      color: c('pine.text2'), [PHONE]: { p: `0 ${PHONE_SIDE} ${bar ? `calc(${BAR_HEIGHT} + 1.5rem)` : '1.5rem'}` } }}>
      <Box component="p" sx={{ m: 0 }}>
        {LICENCE.credit}. Every file you download here, on its own or together, is free to share and remix with credit,
        under the same licence, not for sale.
      </Box>
      {/* A new tab, so the maze and the choices made stay; no referrer, so the visit stays private. */}
      <Link href={LICENCE.url} target="_blank" rel="license noreferrer"
        sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, fontWeight: 700 }}>
        Licence: {LICENCE.shortName} (opens in a new tab)
      </Link>
    </Box>
  );
}
