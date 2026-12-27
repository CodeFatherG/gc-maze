// A small square of a print colour. Its name is always beside it in words.
import Box from '@mui/material/Box';
import type { PrintColour } from '../../domain/print-kit/index.ts';
import { c } from './styles.ts';

export default function Swatch({ colour, size = 14 }: { colour: PrintColour; size?: number }) {
  return (
    <Box component="span" aria-hidden="true" style={{ backgroundColor: colour.code }}
      sx={{ boxSizing: 'border-box', width: size, height: size, borderRadius: '4px', flex: 'none', border: '1px solid', borderColor: c('pine.fieldBorder') }} />
  );
}
