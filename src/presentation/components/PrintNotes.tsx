// Printer setup, colours and assembly order, from the same notes the full download carries.
import Box from '@mui/material/Box';
import { PRINT_NOTES } from '../../domain/print-kit/print-notes.ts';
import { PHONE, c } from './styles.ts';

const list = { m: 0, pl: '1.2rem', fontSize: '0.875rem', lineHeight: 1.6, color: c('pine.text2') };
const h4 = { m: '0 0 0.5rem', fontSize: '1rem', fontWeight: 700, lineHeight: 1.45 };

export const notesGrid = {
  display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '2rem',
  [PHONE]: { gridTemplateColumns: '1fr', gap: '1.25rem' },
};

export default function PrintNotes() {
  const [first, ...rest] = PRINT_NOTES.assembly;
  return (
    <>
      <div>
        <Box component="h4" sx={h4}>Printer setup</Box>
        <Box component="ul" sx={list}>
          {PRINT_NOTES.setup.map((note) => <li key={note}>{note}</li>)}
        </Box>
      </div>
      <div>
        <Box component="h4" sx={h4}>Colours</Box>
        <Box component="ul" sx={list}>
          {PRINT_NOTES.colours.map((note) => <li key={note}>{note}</li>)}
        </Box>
      </div>
      <div>
        <Box component="h4" id="assembly-title" sx={h4}>Assembly order</Box>
        <Box component="ol" aria-labelledby="assembly-title" sx={list}>
          <li><strong>{first}</strong></li>
          {rest.map((step) => <li key={step}>{step}</li>)}
        </Box>
      </div>
    </>
  );
}
