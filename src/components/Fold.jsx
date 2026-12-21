// A Box & bow card: on a phone an accordion that starts closed; on a desktop always open, with no toggle.
import { useState } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Accordion from '@mui/material/Accordion';
import AccordionSummary from '@mui/material/AccordionSummary';
import AccordionDetails from '@mui/material/AccordionDetails';
import useMediaQuery from '@mui/material/useMediaQuery';
import { PHONE, card } from './styles.js';

const QUERY = '(max-width: 40rem)';
const heading = { m: '0 0 0.75rem', fontSize: '1rem', fontWeight: 700, lineHeight: 1.45 };

function Chevron() {
  return (
    <Box component="svg" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" sx={{ display: 'block' }}>
      <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" />
    </Box>
  );
}

/** One phone accordion. Mounted only on a phone, so every move to a phone starts it closed. */
function PhoneFold({ id, title, sx, children }) {
  const [open, setOpen] = useState(false);
  return (
    <Accordion
      component="section"
      id={id}
      aria-labelledby={`${id}-title`}
      expanded={open}
      onChange={(_, next) => setOpen(next)}
      disableGutters
      slotProps={{
        heading: { id: `${id}-title`, component: 'h3' },
        // The section is the region; MUI's own details region would duplicate its name.
        region: { role: undefined, id: `${id}-body` },
      }}
      sx={{ ...card, ...sx, p: '0.5rem 1.125rem', '&::before': { display: 'none' }, '&.MuiAccordion-rounded': { borderRadius: '16px' },
        '&.Mui-expanded': { pb: '1.125rem' } }}
    >
      <AccordionSummary
        aria-controls={`${id}-body`}
        expandIcon={<Chevron />}
        sx={{ minHeight: 48, px: '0.25rem', fontSize: '1rem', fontWeight: 700, '& .MuiAccordionSummary-content': { m: 0 } }}
      >
        {title}
      </AccordionSummary>
      <AccordionDetails sx={{ p: 0, mt: '0.75rem' }}>{children}</AccordionDetails>
    </Accordion>
  );
}

export default function Fold({ id, title, sx, bodySx, children }) {
  const phone = useMediaQuery(QUERY, { noSsr: true });
  if (phone) {
    return <PhoneFold id={id} title={title} sx={sx}><Box sx={bodySx}>{children}</Box></PhoneFold>;
  }
  return (
    <Card component="section" id={id} aria-labelledby={`${id}-title`} sx={{ ...card, ...sx }}>
      <Box component="h3" id={`${id}-title`} sx={heading}>{title}</Box>
      <Box id={`${id}-body`} sx={bodySx}>{children}</Box>
    </Card>
  );
}

export { PHONE };
