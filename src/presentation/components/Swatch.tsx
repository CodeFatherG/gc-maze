// A small square of a print colour. Its name is always beside it in words.
import Box from '@mui/material/Box';
import type { PrintColour } from '../../domain/print-kit/index.ts';
import { c } from './styles.ts';

export default function Swatch({ colour }: { colour: PrintColour }) {
  return (
    <Box component="span" aria-hidden="true" style={{ backgroundColor: colour.code }}
      sx={{ boxSizing: 'border-box', width: 14, height: 14, borderRadius: '4px', flex: 'none', border: '1px solid', borderColor: c('pine.fieldBorder') }} />
  );
}
