// Keeps the page address a link to the last maze made, so the Maker can save it or send it on.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { linkQuery, type OpenedLink } from '../../domain/maker-session/link.ts';
import type { RunResult } from '../../domain/maker-session/run-state.ts';

/** Change the address in place: no page load, and nothing added for Back to step through. */
function replaceAddress(url: string): void {
  try {
    history.replaceState(history.state, '', url);
  } catch {
    // Some browsers refuse frequent changes. The maze still shows; the address keeps the link it had.
  }
}

/** Keep the address on the maze last made here or, until one is made, the one the page was opened with. */
export function useLinkAddress(result: RunResult | null, opened: OpenedLink): void {
  const query = useRef(opened.kind === 'maze' ? linkQuery(opened.seed, opened.labelStyle) : null);
  const made = result ? linkQuery(result.seedUsed, result.labelStyle) : null;

  // Keyed on the link, not the result, so showing the solution doesn't touch the address.
  useLayoutEffect(() => {
    if (made === null) return;
    query.current = made;
    replaceAddress(location.pathname + made);
  }, [made]);

  useEffect(() => {
    // The step nav's links leave earlier addresses behind, so Back could bring back an earlier maze's link.
    const keep = () => {
      if (query.current !== null && location.search !== query.current) {
        replaceAddress(location.pathname + query.current + location.hash);
      }
    };
    window.addEventListener('popstate', keep);
    return () => window.removeEventListener('popstate', keep);
  }, []);
}
