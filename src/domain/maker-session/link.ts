// Maker Session: the shared link. The page address holds the seed used, the label style and, for a dense maze, its kind,
// which is all it takes to make the same maze and drawer again.
import { DEFAULT_LABEL_STYLE, LABEL_STYLES, type LabelStyle } from '../drawer-production/index.ts';
import { DEFAULT_KIND, MAZE_KINDS, type MazeKind } from '../maze-design/index.ts';
import { parseDecimalSeed } from './session.ts';

/** What the page was opened with: no link to a maze, a maze, or a link whose maze can't be told. */
export type OpenedLink =
  | { kind: 'none' }
  | { kind: 'maze'; seed: number; labelStyle: LabelStyle; mazeKind: MazeKind }
  | { kind: 'unusable' };

export const UNUSABLE_LINK = "This link doesn't hold a maze we can rebuild. Check the link, or enter the seed.";

/** The link's part of the address, e.g. '?seed=70&label=hex', with '&maze=dense' for a dense maze. */
export const linkQuery = (seed: number, labelStyle: LabelStyle, mazeKind: MazeKind = DEFAULT_KIND): string =>
  `?${new URLSearchParams({ seed: String(seed), label: labelStyle, ...(mazeKind !== DEFAULT_KIND && { maze: mazeKind }) })}`;

/**
 * Read the address's query string. A good seed is enough: a missing or unknown style or kind of maze gives the
 * default one, so links from before there were two kinds still work. Anything else in the address is ignored, since chat apps
 * add tags of their own to links.
 */
export function readLink(search: string): OpenedLink {
  const values = new URLSearchParams(search);
  const seedText = values.get('seed');
  const label = values.get('label');
  if (seedText === null && label === null) return { kind: 'none' };
  const seed = parseDecimalSeed(seedText ?? '');
  if (seed === null) return { kind: 'unusable' };
  return {
    kind: 'maze',
    seed,
    labelStyle: LABEL_STYLES.find((style) => style === label) ?? DEFAULT_LABEL_STYLE,
    mazeKind: MAZE_KINDS.find((mazeKind) => mazeKind === values.get('maze')) ?? DEFAULT_KIND,
  };
}
