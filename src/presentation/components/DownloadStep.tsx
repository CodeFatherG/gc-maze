// Step 4: the whole gift box in one download, with a list of what it holds, or why there is nothing to download yet.
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import StepHeading from './StepHeading.tsx';
import { PHONE, TONES, c, card, hint, message } from './styles.ts';
import { giftBoxContents } from '../../domain/maker-session/gift-box.ts';
import type { GiftBoxState } from '../hooks/useGiftBox.ts';
import type { Bow } from '../../domain/print-kit/print-kit.ts';
import { whyNoDownload, type RunState } from '../../domain/maker-session/run-state.ts';
import { bundleFileName, GETTING_FILES, PARTS_NOT_LOADED } from '../../domain/maker-session/session.ts';

const button = {
  minHeight: 56, px: '1.5rem', border: '2px solid', borderColor: 'primary.main', borderRadius: '12px',
  fontSize: '1.0625rem', fontWeight: 700, lineHeight: 1.45, transition: 'none',
  '&:hover': { bgcolor: 'primary.dark', borderColor: 'primary.dark' },
  [PHONE]: { width: '100%' },
};
const off = { bgcolor: c('pine.sunken'), color: c('pine.text2'), border: '2px dashed', borderColor: c('pine.fieldBorder'), cursor: 'default' };

const REASON = 'download-reason';

export default function DownloadStep({
  run, bow, state, onDownload,
}: { run: RunState; bow: Bow; state: GiftBoxState; onDownload: () => void }) {
  const reason = whyNoDownload(run);
  const { result } = run;
  return (
    <Card component="section" id="step-download" aria-labelledby="step-download-title"
      sx={{ ...card, mt: '1.5rem', border: '2px solid', borderColor: 'primary.main', scrollMarginTop: '1rem',
        [PHONE]: { ...card[PHONE], mt: '1rem', scrollMarginTop: '0.5rem' } }}>
      <StepHeading id="step-download-title" n="4" sx={{ fontSize: '1.5rem', mb: '0.75rem', [PHONE]: { fontSize: '1.25rem' } }}>
        Download your gift box
      </StepHeading>
      {reason === null && result ? (
        <>
          <Box component="ul" aria-label="In this download"
            sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '0.625rem 1.5rem', fontSize: '0.9375rem', [PHONE]: { gridTemplateColumns: '1fr' } }}>
            {giftBoxContents(result.seedUsed, result.labelStyle, bow).map(({ name, detail }) => (
              <Box component="li" key={name} sx={{ display: 'flex', gap: '0.5rem' }}>
                <Box component="span" aria-hidden="true" sx={{ color: 'primary.main', fontWeight: 700 }}>✓</Box>
                <span><strong>{name}</strong>{` · ${detail}`}</span>
              </Box>
            ))}
          </Box>
          <Box component="p" sx={{ ...hint, m: '0.75rem 0 0', overflowWrap: 'anywhere' }}>{bundleFileName(result.seedUsed)}</Box>
        </>
      ) : (
        <Box component="p" id={REASON} sx={{ m: 0, color: c('pine.text2') }}>{reason}</Box>
      )}
      {/* Off is aria-disabled, not disabled, so a keyboard or screen reader still reaches the button and its reason. */}
      <Button variant="contained" disableElevation onClick={() => { if (reason === null) onDownload(); }}
        aria-disabled={reason !== null || undefined} aria-describedby={reason !== null ? REASON : undefined}
        sx={{ ...button, mt: '1rem', ...(reason !== null && { ...off, '&:hover': off }) }}>
        Download everything (.zip)
      </Button>
      <Box aria-live="polite">
        {state === 'loading' && <Box component="p" sx={{ ...hint, m: '0.75rem 0 0' }}>{GETTING_FILES}</Box>}
        {state === 'failed' && (
          <Box component="p" sx={{ ...message, ...TONES.problem, mt: '0.75rem' }}>{PARTS_NOT_LOADED}</Box>
        )}
      </Box>
    </Card>
  );
}
