// The page's steps, and the sections in them: headings that open and close what is under them. All of it stays on the page while
// closed, hidden, so nothing typed, turned or loading is lost.
import type { ReactNode, SyntheticEvent } from 'react';
import { flushSync } from 'react-dom';
import Box from '@mui/material/Box';
import Accordion from '@mui/material/Accordion';
import AccordionSummary from '@mui/material/AccordionSummary';
import AccordionDetails from '@mui/material/AccordionDetails';
import { PHONE, c, type SxObject } from './styles.ts';

interface FoldProps {
  id: string;
  title: string;
  /** Said beside the title while closed: what was picked in it, or why it is locked. */
  note?: string | null;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** Shows and hides at once. MUI's own transition ends a moment later even with no time to take, and the page would jump then. */
function AtOnce({ in: open, children }: { in?: boolean; children?: ReactNode }) {
  return <div hidden={!open}>{children}</div>;
}

/** Closing a section above moves the heading just pressed, so scroll the page to put it back where it was. */
function keepInPlace(heading: Element, change: () => void) {
  const before = heading.getBoundingClientRect().top;
  flushSync(change);
  window.scrollBy({ top: heading.getBoundingClientRect().top - before, behavior: 'instant' });
}

function Icon({ locked }: { locked: boolean }) {
  return (
    <Box component="svg" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"
      sx={{ display: 'block' }}>
      {locked ? <><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></> : <path d="M3 6l5 5 5-5" />}
    </Box>
  );
}

function Fold({ id, title, note, open, onToggle, children, number, locked = false, heading, around, sx, headingSx }: FoldProps & {
  number?: number; locked?: boolean; heading: 'h2' | 'h3'; around: SxObject; sx: SxObject; headingSx: SxObject;
}) {
  const noted = Boolean(note) && !open;
  return (
    // MUI's accordion changes its own margins as it opens, so the space around it is kept out here.
    <Box sx={around}>
      <Accordion
        component="section"
        id={id}
        aria-labelledby={`${id}-title`}
        expanded={open}
        onChange={({ currentTarget }: SyntheticEvent) => { if (!locked) keepInPlace(currentTarget, onToggle); }}
        disableGutters
        slots={{ transition: AtOnce }}
        slotProps={{
          heading: { component: heading },
          // The section is the region; MUI's own details region would duplicate its name.
          region: { role: undefined, id: `${id}-body` },
        }}
        sx={{ border: '1px solid', borderColor: c('pine.border'), bgcolor: 'background.paper', transition: 'none', '&::before': { display: 'none' }, ...sx }}
      >
        {/* Locked is aria-disabled, not disabled, so a keyboard or screen reader still reaches the heading and its reason. */}
        <AccordionSummary
          aria-controls={`${id}-body`}
          aria-labelledby={`${id}-title`}
          aria-describedby={noted ? `${id}-note` : undefined}
          aria-disabled={locked || undefined}
          expandIcon={<Icon locked={locked} />}
          sx={{ fontWeight: 700, lineHeight: 1.45, transition: 'none', ...headingSx, ...(locked && { color: c('pine.text2'), '&:hover:not(.Mui-disabled)': { cursor: 'default' } }),
            '& .MuiAccordionSummary-content': { m: 0, mr: '0.75rem', minWidth: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center',
              justifyContent: 'space-between', gap: '0.125rem 1rem', [PHONE]: { mr: '0.25rem' } },
            '& .MuiAccordionSummary-expandIconWrapper': { color: 'inherit', transition: 'none' } }}
        >
          <Box component="span" id={`${id}-title`} sx={{ display: 'flex', alignItems: 'center', gap: 'min(0.625rem, 10px)', minWidth: 0 }}>
            {number !== undefined && (
              <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: '50%',
                bgcolor: locked ? c('pine.text2') : 'text.primary', color: 'background.default', fontSize: 'min(0.875rem, 18px)', flex: 'none' }}>
                {number}
              </Box>
            )}{' '}
            {title}
          </Box>
          {noted && (
            <Box component="span" id={`${id}-note`} sx={{ minWidth: 0, overflowWrap: 'anywhere', fontSize: '0.8125rem', fontWeight: 600, color: c('pine.text2') }}>
              {note}
            </Box>
          )}
        </AccordionSummary>
        <AccordionDetails sx={{ p: 0, pt: '0.75rem' }}>{children}</AccordionDetails>
      </Accordion>
    </Box>
  );
}

/** One of the page's numbered steps. Locked, it can't be opened. */
export function Step(props: FoldProps & { number: number; locked: boolean }) {
  return (
    <Fold {...props} heading="h2" around={{ mt: '1rem', [PHONE]: { mt: '0.75rem' } }}
      sx={{ scrollMarginTop: '1rem', p: props.open ? '0.5rem 1.5rem 0.75rem' : '0.5rem 1.5rem', '&.MuiAccordion-rounded': { borderRadius: '16px' },
        [PHONE]: { scrollMarginTop: '0.5rem', p: props.open ? '0.25rem min(0.625rem, 10px) 0.125rem' : '0.25rem min(0.625rem, 10px)' } }}
      headingSx={{ minHeight: 56, p: '0.375rem 0.25rem', fontSize: '1.25rem', [PHONE]: { fontSize: 'min(1.125rem, 9vw)' } }} />
  );
}

/** A part of a step. */
export function Section(props: FoldProps) {
  return (
    <Fold {...props} heading="h3" around={{ mb: '0.75rem', [PHONE]: { mb: '0.625rem' } }}
      sx={{ p: props.open ? '0.25rem 1.25rem 1.25rem' : '0.25rem 1.25rem', '&.MuiAccordion-rounded': { borderRadius: '12px' },
        [PHONE]: { p: props.open ? '0.125rem min(0.75rem, 12px) 1rem' : '0.125rem min(0.75rem, 12px)' } }}
      headingSx={{ minHeight: 48, p: '0.125rem 0.25rem', fontSize: '1rem' }} />
  );
}
