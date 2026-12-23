// Maker Session: the shared link. The page address holds the seed used and the label style, which is all it takes to
// make the same maze and drawer again.
import { DEFAULT_LABEL_STYLE, LABEL_STYLES, type LabelStyle } from '../drawer-production/index.ts';
import { parseSeed } from './session.ts';

/** What the page was opened with: no link to a maze, a maze, or a link whose maze can't be told. */
export type OpenedLink =
  | { kind: 'none' }
  | { kind: 'maze'; seed: number; labelStyle: LabelStyle }
  | { kind: 'unusable' };

export const UNUSABLE_LINK = "This link doesn't hold a maze we can rebuild. Check the link, or enter the seed.";

/** The link's part of the address, e.g. '?seed=70&label=hex'. */
export const linkQuery = (seed: number, labelStyle: LabelStyle): string =>
  `?${new URLSearchParams({ seed: String(seed), label: labelStyle })}`;

/**
 * Read the address's query string. A good seed is enough: a missing or unknown style gives the default one. Anything
 * else in the address is ignored, since chat apps add tags of their own to links.
 */
export function readLink(search: string): OpenedLink {
  const values = new URLSearchParams(search);
  const seedText = values.get('seed');
  const label = values.get('label');
  if (seedText === null && label === null) return { kind: 'none' };
  const seed = parseSeed(seedText ?? '');
  if (seed === null) return { kind: 'unusable' };
  return { kind: 'maze', seed, labelStyle: LABEL_STYLES.find((style) => style === label) ?? DEFAULT_LABEL_STYLE };
}
