// Maker Session's public face: what the Maker is told, the shared link, what a run shows and what the full download holds.
export * from './session.ts';
export * from './link.ts';
export * from './run-state.ts';
export * from './gift-box.ts';
export * from './present.ts';
export * from './views.ts';

// Maker Session is the gateway between the Maker and the core: the page reaches the other contexts only through it,
// so what the page shows of them is named here.
export { DEFAULT_LABEL_STYLE, LABEL_STYLE_NAMES, LABEL_STYLES, type LabelStyle } from '../drawer-production/index.ts';
export {
  DEFAULT_KIND, DIFFICULTIES, MAZE_KINDS, noSeedFits, type Cell, type Difficulty, type MazeKind, type MazeRequest, type MazeStats,
  type Meaning, type Preset,
} from '../maze-design/index.ts';
export { stepLists } from '../solution-guide/index.ts';
