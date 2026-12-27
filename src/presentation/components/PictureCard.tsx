// One option of a choice made by picture, such as a base or a bow: a radio button drawn as a card.
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Radio from '@mui/material/Radio';
import { ring } from '../theme/theme.ts';
import { c } from './styles.ts';

/** The name above a set of picture cards. */
export const pickerLegend = {
  fontWeight: 600, mb: '0.75rem', p: 0, color: 'text.primary', fontSize: '1rem', lineHeight: 1.45,
  '&.Mui-focused': { color: 'text.primary' },
};

/** Goes inside a RadioGroup. `children` names the option; `detail` says more about it, and is read with the name. */
export default function PictureCard({ value, picture, filter, detail, children }: {
  value: string; picture: string;
  /** What gives the picture its colours (PictureColours); without it, the picture shows as it is. */
  filter?: string; detail?: string; children: ReactNode;
}) {
  return (
    <Box component="label"
      sx={(theme) => ({
        display: 'flex', flexDirection: 'column', gap: '0.375rem', p: 'min(0.5rem, 8px)', border: '2px solid',
        borderColor: theme.vars.palette.pine.border, borderRadius: '12px', bgcolor: 'background.paper',
        cursor: 'pointer', fontSize: '0.8125rem', fontWeight: 600,
        '&:has(input:checked)': { borderColor: theme.vars.palette.pine.chosenBow },
        '&:has(input:focus-visible)': { ...ring(theme), outlineColor: theme.vars.palette.pine.bowFocusRing },
      })}>
      <Box component="span" sx={{ display: 'block', borderRadius: '8px', overflow: 'hidden', bgcolor: c('pine.sunken') }}>
        <Box component="img" src={picture} alt="" width={240} height={184} decoding="async" style={{ filter }}
          sx={{ display: 'block', width: '100%', height: 'auto' }} />
      </Box>
      <Box component="span" sx={{ display: 'flex', gap: '0.25rem', alignItems: 'center', lineHeight: 1.2 }}>
        <Radio value={value} size="small"
          sx={{ p: '2px', color: c('pine.fieldBorder'), '&.Mui-checked': { color: 'primary.main' } }} />
        {' '}{children}
      </Box>
      {detail && <Box component="span" sx={{ fontWeight: 400, lineHeight: 1.45, color: 'text.secondary' }}>{detail}</Box>}
    </Box>
  );
}
