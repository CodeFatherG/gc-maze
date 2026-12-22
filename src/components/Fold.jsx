// A Box & bow card: on a phone an accordion that starts closed; on a desktop always open, with no toggle.
import { useLayoutEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Accordion from '@mui/material/Accordion';
import AccordionSummary from '@mui/material/AccordionSummary';
import AccordionDetails from '@mui/material/AccordionDetails';
import useMediaQuery from '@mui/material/useMediaQuery';
import { PHONE_QUERY, card } from './styles.js';
import { ring } from '../theme/theme.js';

const FOCUSABLE = 'a[href], button, input';

const heading = (theme) => ({
  m: '0 0 0.75rem', fontSize: '1rem', fontWeight: 700, lineHeight: 1.45,
  // A heading that takes focus when its toggle goes away shows the same ring.
  '&[tabindex="-1"]:focus': ring(theme),
});

function Chevron() {
  return (
    <Box component="svg" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" sx={{ display: 'block' }}>
      <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" />
    </Box>
  );
}

/** One phone accordion. Mounted only on a phone, so every move to a phone starts it closed. */
function PhoneFold({ id, title, sx, children, sectionRef }) {
  const [open, setOpen] = useState(false);
  return (
    <Accordion
      ref={sectionRef}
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

/** Where keyboard focus should go once the section has switched between phone and desktop. */
function planFocus(section, toPhone) {
  const active = document.activeElement;
  if (!section || !active || !section.contains(active)) return null;
  const toggle = section.querySelector('h3 button');
  if (toPhone) return { to: 'toggle' }; // the body is about to fold away
  if (active === toggle) return { to: 'heading' }; // the toggle is about to go away
  const body = section.querySelector(`[id$="-body"]`);
  return { to: 'body', index: [...body.querySelectorAll(FOCUSABLE)].indexOf(active) };
}

export default function Fold({ id, title, sx, bodySx, children }) {
  const phone = useMediaQuery(PHONE_QUERY, { noSsr: true });
  const section = useRef(null);
  const wasPhone = useRef(phone);
  const plan = useRef(null);
  // Never leave keyboard focus on something that just disappeared: read it before the switch renders.
  if (wasPhone.current !== phone) {
    plan.current = planFocus(section.current, phone);
    wasPhone.current = phone;
  }
  useLayoutEffect(() => {
    const p = plan.current;
    plan.current = null;
    const el = section.current;
    if (!p || !el) return;
    if (p.to === 'toggle') el.querySelector('h3 button')?.focus();
    else if (p.to === 'heading') {
      const h = el.querySelector('h3');
      h.tabIndex = -1;
      h.focus();
    } else {
      el.querySelector(`[id$="-body"]`)?.querySelectorAll(FOCUSABLE)[p.index]?.focus();
    }
  }, [phone]);

  if (phone) {
    return <PhoneFold id={id} title={title} sx={sx} sectionRef={section}><Box sx={bodySx}>{children}</Box></PhoneFold>;
  }
  return (
    <Card ref={section} component="section" id={id} aria-labelledby={`${id}-title`} sx={{ ...card, ...sx }}>
      <Box component="h3" id={`${id}-title`} sx={heading}>{title}</Box>
      <Box id={`${id}-body`} sx={bodySx}>{children}</Box>
    </Card>
  );
}

