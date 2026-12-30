// Printer setup, colours and assembly order, from the same notes the full download carries.
import Box from '@mui/material/Box';
import { printNotes, type Extra, type PresentColours, type Tag } from '../../domain/print-kit/index.ts';
import { PHONE, c } from './styles.ts';

const list = { m: 0, pl: '1.2rem', fontSize: '0.875rem', lineHeight: 1.6, overflowWrap: 'anywhere', color: c('pine.text2') };
const h4 = { m: '0 0 0.5rem', fontSize: '1rem', fontWeight: 700, lineHeight: 1.45 };

export const notesGrid = {
  display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '2rem',
  [PHONE]: { gridTemplateColumns: '1fr', gap: '1.25rem' },
};

export default function PrintNotes({ colours: chosen, tag, extras }: { colours: PresentColours; tag: Tag; extras: readonly Extra[] }) {
  const { setup, colours, assembly } = printNotes(chosen, tag, extras);
  return (
    <>
      <div>
        <Box component="h4" sx={h4}>Printer setup</Box>
        <Box component="ul" sx={list}>
          {setup.map((note) => <li key={note}>{note}</li>)}
        </Box>
      </div>
      <div>
        <Box component="h4" sx={h4}>Colours</Box>
        <Box component="ul" sx={list}>
          {colours.map((note) => <li key={note}>{note}</li>)}
        </Box>
      </div>
      <div>
        <Box component="h4" id="assembly-title" sx={h4}>Assembly order</Box>
        <Box component="ol" aria-labelledby="assembly-title" sx={list}>
          {assembly.map((step) => <li key={step}>{step}</li>)}
        </Box>
      </div>
    </>
  );
}
