// Step 2: progress, messages styled by how serious they are, the accepted maze's stats and map, and the
// downloads: the drawer, the solution sheet, and everything in one zip.
import { createPortal } from 'react-dom';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import StepHeading from './StepHeading.tsx';
import MazeMap from './MazeMap.tsx';
import { PHONE, c, card, hint, visuallyHidden } from './styles.ts';
import { stepLists } from '../solution/solution.ts';
import type { Cell, MazeStats } from '../maze/maze.ts';
import type { FileKind } from '../worker/protocol.ts';
import type { RunState } from '../run/run-state.ts';
import { SEED_NOTE } from '../session/session.ts';
import type { SxObject } from './styles.ts';

const TONES: Record<'notice' | 'problem', SxObject> = {
  notice: { bgcolor: c('notice.bg'), color: c('notice.text'), borderColor: c('notice.border') },
  problem: { bgcolor: c('problem.bg'), color: c('problem.text'), borderColor: c('problem.border') },
};

const message = {
  m: 0, border: '1px solid transparent', borderRadius: '10px', p: '0.75rem 0.875rem', fontSize: '0.9375rem',
  lineHeight: 1.45,
};

const label = { m: 0, fontSize: '0.8125rem', fontWeight: 600, color: 'text.secondary', lineHeight: 1.45 };

const STATS: ReadonlyArray<readonly [name: string, id: string, key: keyof MazeStats]> = [
  ['Moves', 'moves', 'moves'],
  ['Push-backs', 'pushes', 'pushes'],
  ['Turns', 'turns', 'turns'],
  ['Dead ends', 'dead-ends', 'deadEnds'],
];

const download = {
  minHeight: 48, px: '1.25rem', border: '2px solid', borderColor: 'primary.main', borderRadius: '12px',
  fontWeight: 700, lineHeight: 1.45, transition: 'none',
  '&:hover': { borderColor: 'primary.dark' },
  '&.Mui-disabled': { opacity: 0.6, borderColor: 'primary.main' },
};

/**
 * Print only the solution sheet: the page is marked so the print styles show the sheet alone, until the
 * browser says printing is over (or the next run starts). Printing the page any other way prints the page.
 */
function printSheet() {
  const html = document.documentElement;
  html.dataset.printSheet = '';
  const done = () => {
    delete html.dataset.printSheet;
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  try {
    window.print();
  } catch {
    // No print dialog (blocked or unsupported): don't leave later prints showing the sheet.
    done();
  }
}

/** The steps as text for screen readers, while the Maker has the solution shown (the sheet's lines). */
function SolutionSteps({ route }: { route: Cell[] }) {
  const { opening, closing } = stepLists(route);
  const lists: Array<[name: string, lines: string[]]> = [['To open', opening], ['To close (for you)', closing]];
  return lists.map(([name, lines]) => (
    <Box component="ol" key={name} aria-label={name} sx={{ ...visuallyHidden, m: 0, p: 0 }}>
      {lines.map((line, i) => <li key={i}>{line}</li>)}
    </Box>
  ));
}

export default function CheckStep({
  run, onSave, sheetUrl, onToggleRoute,
}: { run: RunState; onSave: (kind: FileKind) => void; sheetUrl: string | null; onToggleRoute: () => void }) {
  const { status, alert, result, started } = run;
  return (
    <Card
      component="section"
      id="step-check"
      aria-labelledby="step-check-title"
      sx={{ ...card, scrollMarginTop: '1rem', flex: '999 1 30rem', minWidth: 0, display: 'flex',
        flexDirection: 'column', gap: '1rem', [PHONE]: { ...card[PHONE], scrollMarginTop: '0.5rem' } }}
    >
      <StepHeading id="step-check-title" n="2" sx={{ mb: '0.25rem' }}>Check your maze</StepHeading>
      <Box component="p" role="status" aria-live="polite" sx={{ m: 0, color: c('pine.text2'), fontSize: '0.9375rem' }}>
        {status}
      </Box>
      <Box component="p" id="check-hint" hidden={started} sx={{ ...hint, m: 0, fontSize: '0.9375rem' }}>
        Press Generate maze and your maze shows here.
      </Box>
      <Alert
        icon={false}
        hidden={!alert}
        data-tone={alert?.tone}
        sx={{ ...message, display: 'block', ...(alert?.tone ? TONES[alert.tone] : {}),
          '& .MuiAlert-message': { p: 0, overflow: 'visible' } }}
      >
        {alert?.text ?? ''}
      </Alert>

      <Box
        component="section"
        data-testid="result"
        hidden={!result}
        aria-labelledby="result-title"
        sx={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
      >
        <Box component="h3" id="result-title" sx={label}>Your result</Box>
        <Box component="p" sx={{ m: 0, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          <Box component="span" sx={label}>Seed used</Box>{' '}
          <Box component="span" data-testid="seed-used"
            sx={{ fontSize: '2.75rem', fontWeight: 800, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
            {result ? String(result.seedUsed) : ''}
          </Box>
        </Box>
        <Box component="p" data-testid="seed-note" data-new-part="" hidden={!result} sx={{ ...hint, m: 0, fontSize: '0.875rem' }}>
          {SEED_NOTE}
        </Box>
        <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.625rem', m: 0 }}>
          {STATS.map(([name, id, key]) => (
            <Box key={id} sx={{ bgcolor: c('pine.sunken'), borderRadius: '10px', p: '0.75rem' }}>
              <Box component="dt" sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>{name}</Box>
              <Box component="dd" data-testid={`stat-${id}`}
                sx={{ m: '0.125rem 0 0', fontSize: '1.5rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                {result ? String(result.stats[key]) : ''}
              </Box>
            </Box>
          ))}
        </Box>
        <Box component="p" sx={{ m: 0, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          <Box component="span" sx={label}>Seed label (big dot = 1)</Box>{' '}
          <Box component="span" data-testid="seed-label"
            sx={{ fontFamily: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace', fontSize: '1.25rem', fontWeight: 700,
              letterSpacing: '0.05em' }}>
            {result?.label ?? ''}
          </Box>
        </Box>
        <Box data-new-part="" hidden={!result?.map}
          sx={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
          {result?.map && <MazeMap map={result.map} seed={result.seedUsed} routeShown={result.routeShown} />}
          {result?.map && result.routeShown && <SolutionSteps route={result.map.route} />}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxWidth: '16rem' }}>
            <Button variant="outlined" onClick={onToggleRoute}
              sx={{ ...download, minHeight: 44, bgcolor: 'background.paper', color: 'primary.main' }}>
              {result?.routeShown ? 'Hide solution' : 'Show solution'}
            </Button>
          </Box>
        </Box>
        <Box component="p" data-testid="fit-summary" hidden={!result?.summary}
          sx={{ m: 0, borderRadius: '10px', p: '0.75rem 0.875rem', bgcolor: c('pine.okBg'), color: c('pine.okText'),
            fontSize: '0.9375rem', fontWeight: 600 }}>
          {result?.summary ?? ''}
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <Button variant="contained" disableElevation data-testid="download-zip" disabled={!result?.released}
            onClick={() => onSave('zip')}
            sx={{ ...download, '&.Mui-disabled': { ...download['&.Mui-disabled'], bgcolor: 'primary.main', color: 'primary.contrastText' } }}>
            Download everything (.zip)
          </Button>
          <Button variant="outlined" data-testid="download-stl" disabled={!result?.released} onClick={() => onSave('stl')}
            sx={{ ...download, bgcolor: 'background.paper', color: 'primary.main',
              '&.Mui-disabled': { ...download['&.Mui-disabled'], color: 'primary.main' } }}>
            Download drawer only (.stl)
          </Button>
          <Button variant="outlined" data-new-part="" disabled={!result?.released} onClick={() => onSave('png')}
            sx={{ ...download, bgcolor: 'background.paper', color: 'primary.main',
              '&.Mui-disabled': { ...download['&.Mui-disabled'], color: 'primary.main' } }}>
            Download solution sheet (.png)
          </Button>
          <Button variant="outlined" data-new-part="" disabled={!result?.released || !sheetUrl} onClick={printSheet}
            sx={{ ...download, bgcolor: 'background.paper', color: 'primary.main',
              '&.Mui-disabled': { ...download['&.Mui-disabled'], color: 'primary.main' } }}>
            Print solution sheet
          </Button>
        </Box>
      </Box>
      {createPortal(
        <img className="print-sheet" data-testid="print-sheet" src={sheetUrl ?? undefined}
          alt={result ? `Solution sheet for seed ${result.seedUsed}` : 'Solution sheet'} />,
        document.body,
      )}
    </Card>
  );
}
