// Step 4: the whole gift box, or why there is nothing to download yet.
import type { ComponentProps } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import GiftBox from './GiftBox.tsx';
import StepHeading from './StepHeading.tsx';
import { PHONE, c, card } from './styles.ts';
import { whyNoDownload, type RunState } from '../../domain/maker-session/index.ts';

export default function DownloadStep({ run, ...giftBox }: { run: RunState } & Omit<ComponentProps<typeof GiftBox>, 'result'>) {
  const reason = whyNoDownload(run);
  return (
    <Card component="section" id="step-download" aria-labelledby="step-download-title"
      sx={{ ...card, mt: '1.5rem', border: '2px solid', borderColor: 'primary.main', scrollMarginTop: '1rem',
        [PHONE]: { ...card[PHONE], mt: '1rem', scrollMarginTop: '0.5rem' } }}>
      <StepHeading id="step-download-title" n="4" sx={{ fontSize: '1.5rem', mb: '0.75rem', [PHONE]: { fontSize: 'min(1.25rem, 11vw)' } }}>
        Download your gift box
      </StepHeading>
      {reason && <Box component="p" sx={{ m: '0 0 1rem', color: c('pine.text2') }}>{reason}</Box>}
      <GiftBox result={reason === null ? run.result : null} {...giftBox} />
    </Card>
  );
}
