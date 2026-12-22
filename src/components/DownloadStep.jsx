// Step 4: where the full gift box download will go.
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import StepHeading from './StepHeading.jsx';
import { PHONE, card } from './styles.ts';

export default function DownloadStep() {
  return (
    <Card component="section" id="step-download" aria-labelledby="step-download-title"
      sx={{ ...card, mt: '1.5rem', border: '2px solid', borderColor: 'primary.main', scrollMarginTop: '1rem',
        [PHONE]: { ...card[PHONE], mt: '1rem', scrollMarginTop: '0.5rem' } }}>
      <StepHeading id="step-download-title" n="4" sx={{ fontSize: '1.5rem', mb: '0.75rem', [PHONE]: { fontSize: '1.25rem' } }}>
        Download your gift box
      </StepHeading>
      <Box component="p" sx={(t) => ({ m: 0, color: t.vars.palette.pine.text2 })}>
        Your drawer downloads from step 2 once it passes every fit test, and the box parts and bow are in step 3. One
        download with everything comes here next.
      </Box>
    </Card>
  );
}
