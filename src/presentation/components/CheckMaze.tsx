// Check your maze: how the seed is engraved, and the accepted maze's stats, 3D view and map.
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LabelStyleChoice from './LabelStyleChoice.tsx';
import MazeMap from './MazeMap.tsx';
import DrawerView from './DrawerView.tsx';
import type { PrintColour } from '../../domain/print-kit/index.ts';
import ShareLink from './ShareLink.tsx';
import { TIGHT_PHONE, c, hint, outlined, visuallyHidden } from './styles.ts';
import {
  DEFAULT_KIND, MAZE_KIND_NAMES, SEED_NOTE, difficultyName, stepLists, type Cell, type LabelStyle,
  type RunResult, type RunState,
} from '../../domain/maker-session/index.ts';

const label = { m: 0, fontSize: '0.8125rem', fontWeight: 600, color: 'text.secondary', lineHeight: 1.45 };

const statsOf = ({ difficulty, stats }: RunResult): Record<string, string> => ({
  difficulty: difficultyName(difficulty),
  moves: String(stats.moves),
  pushes: String(stats.pushes),
  'wrong-slides': String(stats.wrongSlides),
});
const STATS: ReadonlyArray<readonly [name: string, id: string]> = [
  ['Difficulty', 'difficulty'],
  ['Moves', 'moves'],
  ['Push-backs', 'pushes'],
  ['Wrong slides past a turn', 'wrong-slides'],
];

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

export default function CheckMaze({ run: { running, result }, labelStyle, onStyle, onToggleRoute, drawer, drawerColour }: {
  run: RunState; labelStyle: LabelStyle; onStyle: (style: LabelStyle) => void; onToggleRoute: () => void; drawer: ArrayBuffer | null;
  drawerColour: PrintColour;
}) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <Box component="p" hidden={running || Boolean(result)} sx={{ ...hint, m: 0, fontSize: '0.9375rem' }}>
        Press Generate maze and your maze shows here.
      </Box>
      <LabelStyleChoice chosen={labelStyle} busy={running} mazeShown={Boolean(result)} onChoose={onStyle} />

      <Box
        component="section"
        data-testid="result"
        hidden={!result}
        aria-labelledby="result-title"
        sx={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
      >
        <Box component="h4" id="result-title" sx={label}>Your result</Box>
        <Box component="p" sx={{ m: 0, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          <Box component="span" sx={label}>Seed used</Box>{' '}
          <Box component="span" data-testid="seed-used"
            sx={{ fontSize: 'min(2.75rem, 20vw)', fontWeight: 800, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
            {result ? String(result.seedUsed) : ''}
          </Box>
          <Box component="span" data-testid="maze-kind" sx={{ fontSize: '1.0625rem', fontWeight: 700 }}>
            {result ? `${MAZE_KIND_NAMES[result.mazeKind]} maze` : ''}
          </Box>
        </Box>
        <Box component="p" data-testid="seed-note" hidden={!result} sx={{ ...hint, m: 0, fontSize: '0.875rem' }}>
          {SEED_NOTE}
        </Box>
        {result && <ShareLink seed={result.seedUsed} labelStyle={result.labelStyle} mazeKind={result.mazeKind} />}
        <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.625rem', m: 0,
          [TIGHT_PHONE]: { gridTemplateColumns: 'minmax(0, 1fr)' } }}>
          {STATS.map(([name, id]) => (
            <Box key={id} sx={{ bgcolor: c('pine.sunken'), borderRadius: '10px', p: '0.75rem' }}>
              <Box component="dt" sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>{name}</Box>
              <Box component="dd" data-testid={`stat-${id}`}
                sx={{ m: '0.125rem 0 0', fontSize: '1.5rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                {result ? statsOf(result)[id] : ''}
              </Box>
            </Box>
          ))}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
          <DrawerView seed={result?.seedUsed ?? 0} mazeKind={result?.mazeKind ?? DEFAULT_KIND} drawer={drawer} colour={drawerColour} />
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxWidth: '100%' }}>
            <Box component="p" sx={{ m: 0, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              <Box component="span" sx={label}>{result?.labelStyle === 'binary' ? 'Seed label (big dot = 1)' : 'Seed label'}</Box>{' '}
              <Box component="span" data-testid="seed-label"
                sx={{ fontFamily: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace', fontSize: '1.25rem', fontWeight: 700,
                  letterSpacing: '0.05em' }}>
                {result?.label ?? ''}
              </Box>
            </Box>
            <Box hidden={!result?.map}
              sx={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
              {result?.map && <MazeMap map={result.map} seed={result.seedUsed} mazeKind={result.mazeKind} routeShown={result.routeShown} />}
              {result?.map && result.routeShown && <SolutionSteps route={result.map.route} />}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxWidth: '16rem' }}>
                <Button variant="outlined" onClick={onToggleRoute}
                  sx={{ ...outlined, minHeight: 44, bgcolor: 'background.paper', color: 'primary.main' }}>
                  {result?.routeShown ? 'Hide solution' : 'Show solution'}
                </Button>
              </Box>
            </Box>
          </Box>
        </Box>
        <Box component="p" data-testid="fit-summary" hidden={!result?.summary}
          sx={{ m: 0, borderRadius: '10px', p: '0.75rem 0.875rem', bgcolor: c('pine.okBg'), color: c('pine.okText'),
            fontSize: '0.9375rem', fontWeight: 600 }}>
          {result?.summary ?? ''}
        </Box>
      </Box>
    </Box>
  );
}
