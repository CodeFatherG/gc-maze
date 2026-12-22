import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import { stepHeading, type SxObject } from './styles.ts';

/** "<n> <title>" as the step's h2, with the number in a dark disc. */
export default function StepHeading({ id, n, children, sx }: { id: string; n: string; children: ReactNode; sx?: SxObject }) {
  return (
    <Box component="h2" id={id} sx={{ ...stepHeading, ...sx }}>
      <Box
        component="span"
        sx={{
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28,
          borderRadius: '50%', bgcolor: 'text.primary', color: 'background.default', fontSize: '0.875rem',
          fontWeight: 700, flex: 'none',
        }}
      >
        {n}
      </Box>{' '}
      {children}
    </Box>
  );
}
