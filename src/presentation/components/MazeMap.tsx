// The map preview: the same map as the solution sheet, in cell units. The route isn't on the page at all
// until the Maker asks for it, so the Recipient can't see it by accident.
import Box from '@mui/material/Box';
import { seedInWords, type MazeKind, type MazeMap as MazeMapData } from '../../domain/maker-session/index.ts';

// Brighter than the sheet's red so the route stands out on both card colours (at least 3:1, WCAG 1.4.11).
const ROUTE = '#E0203A';
const START_DOT = 'rgb(0, 140, 60)';
// Line widths and the exit tail as on the sheet (62 px cells there).
const WALL = 5 / 62;
const ROUTE_WIDTH = 7 / 62;
const DOT = 12 / 62;
const TAIL = 25 / 62;

export default function MazeMap({ map, seed, mazeKind, routeShown }: { map: MazeMapData; seed: number; mazeKind: MazeKind; routeShown: boolean }) {
  const points: Array<[x: number, y: number]> = [...map.route.map(([c, r]): [number, number] => [c + 0.5, r + 0.5]), [map.exitCol + 0.5, map.rows + TAIL]];
  const [sx, sy] = points[0];
  return (
    <Box
      component="svg"
      role="img"
      aria-label={`Maze map for seed ${seedInWords(seed, mazeKind)}, route ${routeShown ? 'shown in red' : 'hidden'}`}
      viewBox={`-0.25 -0.25 ${map.cols + 0.5} ${map.rows + 0.9}`}
      sx={{ display: 'block', width: '8.5rem', maxWidth: '100%', height: 'auto', color: 'text.primary', flex: 'none' }}
    >
      {map.walls.map(([c1, r1, c2, r2]) => (
        <line key={`${c1},${r1},${c2},${r2}`} data-part="wall" x1={c1} y1={r1} x2={c2} y2={r2}
          stroke="currentColor" strokeWidth={WALL} strokeLinecap="square" />
      ))}
      {routeShown && (
        <polyline data-part="route" points={points.map((p) => p.join(',')).join(' ')} fill="none" stroke={ROUTE}
          strokeWidth={ROUTE_WIDTH} strokeLinejoin="round" strokeLinecap="round" />
      )}
      <circle data-part="start" cx={sx} cy={sy} r={DOT} fill={START_DOT} />
    </Box>
  );
}
