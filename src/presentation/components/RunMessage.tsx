// How the run is going, and what went wrong: between the two sections of the first step, so it shows whichever of them is open.
import type { Ref } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import { TONES, c, message } from './styles.ts';
import type { RunState } from '../../domain/maker-session/index.ts';

export default function RunMessage({ ref, run: { status, alert } }: { ref: Ref<HTMLDivElement>; run: RunState }) {
  return (
    <Box ref={ref} sx={{ mx: '0.25rem', scrollMarginBlock: '0.5rem' }}>
      <Box component="p" role="status" aria-live="polite" sx={{ m: 0, pb: '0.75rem', color: c('pine.text2'), fontSize: '0.9375rem', '&:empty': { p: 0 } }}>
        {status}
      </Box>
      <Alert icon={false} hidden={!alert} data-tone={alert?.tone} sx={{ ...message, ...(alert?.tone ? TONES[alert.tone] : {}), mb: '0.75rem' }}>
        {alert?.text ?? ''}
      </Alert>
    </Box>
  );
}
