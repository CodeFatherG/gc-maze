// A Box & bow card: on a phone an accordion that starts closed; on a desktop always open, with no toggle.
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { Theme } from '@mui/material/styles';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Accordion from '@mui/material/Accordion';
import AccordionSummary from '@mui/material/AccordionSummary';
import AccordionDetails from '@mui/material/AccordionDetails';
import useMediaQuery from '@mui/material/useMediaQuery';
import { PHONE, PHONE_CARD_SIDE, PHONE_QUERY, card, type SxObject } from './styles.ts';
import { ring } from '../theme/theme.ts';

const FOCUSABLE = 'a[href], button, input';

/** Where focus goes after a switch: the phone toggle, the desktop heading, or the same control in the body. */
type FocusPlan = { to: 'toggle' } | { to: 'heading' } | { to: 'body'; index: number };

interface FoldProps {
  id: string;
  title: ReactNode;
  sx?: SxObject;
  bodySx?: SxObject;
  children: ReactNode;
}

const heading = (theme: Theme) => ({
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
function PhoneFold({
  id, title, sx, children, sectionRef,
}: Omit<FoldProps, 'bodySx'> & { sectionRef: RefObject<HTMLDivElement | null> }) {
  const [open, setOpen] = useState(false);
  // The card's own phone padding is left out: it would win over the lower one here.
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
      sx={{ ...card, [PHONE]: {}, ...sx, p: `0.5rem ${PHONE_CARD_SIDE}`, '&::before': { display: 'none' }, '&.MuiAccordion-rounded': { borderRadius: '16px' },
        '&.Mui-expanded': { pb: '1.125rem' },
        // A closed section must cut off all it holds: without this, its radio buttons and hidden text lengthen the page.
        '& .MuiCollapse-root': { position: 'relative' } }}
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
function planFocus(section: HTMLElement | null, toPhone: boolean): FocusPlan | null {
  const active = document.activeElement;
  if (!section || !active || !section.contains(active)) return null;
  const toggle = section.querySelector('h3 button');
  if (toPhone) return { to: 'toggle' }; // the body is about to fold away
  if (active === toggle) return { to: 'heading' }; // the toggle is about to go away
  const body = section.querySelector(`[id$="-body"]`)!; // every fold has a body, on a phone and on a desktop
  return { to: 'body', index: [...body.querySelectorAll(FOCUSABLE)].indexOf(active) };
}

export default function Fold({ id, title, sx, bodySx, children }: FoldProps) {
  const phone = useMediaQuery(PHONE_QUERY, { noSsr: true });
  const section = useRef<HTMLDivElement>(null);
  const wasPhone = useRef(phone);
  const plan = useRef<FocusPlan | null>(null);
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
    if (p.to === 'toggle') el.querySelector<HTMLElement>('h3 button')?.focus();
    else if (p.to === 'heading') {
      const h = el.querySelector<HTMLElement>('h3');
      if (h) {
        h.tabIndex = -1;
        h.focus();
      }
    } else {
      el.querySelector(`[id$="-body"]`)?.querySelectorAll<HTMLElement>(FOCUSABLE)[p.index]?.focus();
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

