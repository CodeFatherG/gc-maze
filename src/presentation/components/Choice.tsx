// One button of a set to choose from, such as Easy, Normal and Hard.
import type { ReactNode } from 'react';
import ToggleButton from '@mui/material/ToggleButton';
import { PHONE, c } from './styles.ts';
import { ring } from '../theme/theme.ts';

/**
 * One button of a choice, filled in when chosen. While `busy` it can't be used, but isn't disabled, so a keyboard user who
 * just pressed it keeps their place.
 */
export default function Choice({ value, chosen, busy = false, onChoose, children }: {
  value: string; chosen: boolean; busy?: boolean; onChoose: () => void; children: ReactNode;
}): ReactNode {
  return (
    <ToggleButton
      value={value}
      selected={chosen}
      onChange={() => { if (!busy) onChoose(); }}
      aria-disabled={busy || undefined}
      sx={(theme) => ({
        flex: '1 1 0', minHeight: 44, borderRadius: '10px', textTransform: 'none', fontSize: '0.9375rem',
        fontWeight: 700, lineHeight: 1.45, color: 'text.primary', bgcolor: 'background.paper',
        scrollMarginBlock: '0.5rem', // scrolled to by the keyboard, its focus ring is on screen too
        cursor: busy ? 'progress' : 'pointer', border: '1px solid', borderColor: c('pine.fieldBorder'),
        '&:hover': { bgcolor: c('pine.sunken') },
        '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primary.main', color: 'primary.contrastText', borderColor: 'primary.main' },
        '&.Mui-focusVisible': ring(theme),
        [PHONE]: { px: '0.25rem' }, // some phones' fonts are wide, and four of these share a row
      })}
    >
      {children}
    </ToggleButton>
  );
}
