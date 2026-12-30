// Brand, a link to each step and the privacy pill.
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { flushSync } from 'react-dom';
import type { StepId } from '../hooks/useSteps.ts';
import { PHONE, PHONE_SIDE, TIGHT_PHONE, c } from './styles.ts';

const STEPS: ReadonlyArray<readonly [id: StepId, name: string]> = [['maze', '1 · Maze'], ['customise', '2 · Customise'], ['download', '3 · Download']];

const long = { [PHONE]: { display: 'none' } };
const short = { display: 'none', [PHONE]: { display: 'inline' } };

/** `onShow` opens a step. A locked one stays closed, and the link only brings it on screen. */
export default function TopBar({ onShow }: { onShow: (step: StepId) => void }) {
  return (
    <Box component="header" sx={{ bgcolor: 'background.paper', borderBottom: '1px solid', borderColor: c('pine.border') }}>
      <Box
        sx={{
          maxWidth: '75rem', mx: 'auto', p: '0.5rem 2rem', display: 'flex', alignItems: 'center',
          gap: '0.5rem 1.5rem', flexWrap: 'wrap', [PHONE]: { p: `0.5rem ${PHONE_SIDE}`, gap: '0.5rem' },
        }}
      >
        <Box
          component="p"
          sx={{ display: 'flex', alignItems: 'center', gap: '0.6rem', m: 0, fontWeight: 700, color: 'text.primary',
            [PHONE]: { flex: 1, fontSize: '1rem' } }}
        >
          <Box component="svg" sx={{ color: 'primary.main', flex: 'none' }} width="26" height="26" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="3" y="8" width="18" height="13" rx="2" />
            <path d="M3 12h18M12 8v13M12 8c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1" />
          </Box>
          <span>Gift Card Slide &amp; Seek</span>
        </Box>
        <Box
          component="nav"
          aria-label="Steps"
          sx={{ display: 'flex', gap: '0.25rem 0.5rem', flex: 1, justifyContent: 'center', flexWrap: 'wrap',
            [PHONE]: { order: 3, flex: '1 1 100%', gap: '0.375rem', justifyContent: 'stretch' } }}
        >
          {STEPS.map(([id, name]) => (
            <Link
              key={id}
              href={`#step-${id}`}
              onClick={() => flushSync(() => onShow(id))} // open before the browser scrolls to it
              underline="none"
              sx={{
                display: 'inline-flex', alignItems: 'center', minHeight: 44, px: '0.5rem', borderRadius: '8px',
                fontSize: '0.875rem', fontWeight: 600, color: 'primary.main',
                '&:hover': { bgcolor: c('pine.sunken'), color: 'primary.dark' },
                [PHONE]: { flex: 1, justifyContent: 'center', p: 0, borderRadius: '999px', bgcolor: c('pine.sunken'),
                  color: c('pine.text2'), fontSize: '0.8125rem' },
                // The names may take two lines, which a pill's round ends would cut into.
                [TIGHT_PHONE]: { borderRadius: '10px', textAlign: 'center' },
              }}
            >
              {name}
            </Link>
          ))}
        </Box>
        <Box
          component="p"
          sx={{ m: 0, fontSize: '0.8125rem', fontWeight: 600, color: c('pine.okText'), bgcolor: c('pine.okBg'),
            borderRadius: '999px', p: '0.375rem 0.75rem', [PHONE]: { fontSize: '0.75rem', p: '0.3rem 0.625rem' } }}
        >
          <Box component="span" sx={long}>Runs on your device. Nothing is uploaded.</Box>
          <Box component="span" sx={short}>On your device</Box>
        </Box>
      </Box>
    </Box>
  );
}
