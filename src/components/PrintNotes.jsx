// Printer setup, colours and assembly order.
import Box from '@mui/material/Box';
import { PHONE, c } from './styles.js';

const list = { m: 0, pl: '1.2rem', fontSize: '0.875rem', lineHeight: 1.6, color: c('pine.text2') };
const h4 = { m: '0 0 0.5rem', fontSize: '1rem', fontWeight: 700, lineHeight: 1.45 };

export const notesGrid = {
  display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '2rem',
  [PHONE]: { gridTemplateColumns: '1fr', gap: '1.25rem' },
};

export default function PrintNotes() {
  return (
    <>
      <div>
        <Box component="h4" sx={h4}>Printer setup</Box>
        <Box component="ul" sx={list}>
          <li>A1 mini or any printer with a 180 mm bed or bigger, a 0.4 mm nozzle and PLA.</li>
          <li>No supports and no AMS.</li>
          <li>Print every part in the orientation it loads in.</li>
          <li>Reprinting only the drawer gives a new maze in the same box.</li>
        </Box>
      </div>
      <div>
        <Box component="h4" sx={h4}>Colours</Box>
        <Box component="ul" sx={list}>
          <li>Colours: green for the box top, box base and drawer; red for the ribbons and the bow
            (white for the snowflake; holly is green leaves and red berries).</li>
          <li>Every bow glues onto the centre of the ribbon cross, so none needs a different box.</li>
        </Box>
      </div>
      <div>
        <Box component="h4" id="assembly-title" sx={h4}>Assembly order</Box>
        <Box component="ol" aria-labelledby="assembly-title" sx={list}>
          <li><strong>Test the drawer in the base before gluing anything.</strong></li>
          <li>Glue the top onto the base (the pegs line them up).</li>
          <li>Glue the ribbons into their grooves (the side strips cross the joint).</li>
          <li>Glue the bow to the middle of the ribbon cross.</li>
        </Box>
      </div>
    </>
  );
}
