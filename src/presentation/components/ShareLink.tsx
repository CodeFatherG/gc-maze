// Send the maze shown to someone: the device's share menu on a phone or tablet, a copied link everywhere else.
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { TONES, hint, message, outlined } from './styles.ts';
import type { LabelStyle } from '../../domain/drawer-production/label.ts';
import { linkQuery } from '../../domain/maker-session/link.ts';
import { LINK_COPIED, LINK_NOT_COPIED } from '../../domain/maker-session/session.ts';

/** Some computers have a share menu too, but copying is quicker there. */
const opensShareMenu = (): boolean =>
  typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;

/** The Maker closed the share menu, or pressed again while it was open: nothing went wrong. */
const isNotAFailure = (error: unknown): boolean =>
  error instanceof DOMException && (error.name === 'AbortError' || error.name === 'InvalidStateError');

/** Shown only with a maze. What happened is kept with the link it happened to, so an earlier link's "Link copied." never stays. */
export default function ShareLink({ seed, labelStyle }: { seed: number; labelStyle: LabelStyle }) {
  const [last, setLast] = useState<{ link: string; outcome: 'copied' | 'not-copied' } | null>(null);
  // Built from the maze, not read from the address: that may hold a step, or the browser may have refused to change it.
  const link = new URL(linkQuery(seed, labelStyle), location.href).href;
  // Forgotten, not just hidden: coming back to this link later must not say it was copied then.
  if (last && last.link !== link) setLast(null);
  const outcome = last?.outcome ?? null;
  const shares = opensShareMenu();

  const send = async () => {
    setLast(null);
    if (shares) {
      try {
        await navigator.share({ url: link });
        return;
      } catch (error) {
        if (isNotAFailure(error)) return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      setLast({ link, outcome: 'copied' });
    } catch {
      // Refused, or no clipboard at all.
      setLast({ link, outcome: 'not-copied' });
    }
  };

  return (
    <div>
      <Button variant="outlined" onClick={send} sx={{ ...outlined, bgcolor: 'background.paper', color: 'primary.main' }}>
        {shares ? 'Share link' : 'Copy link'}
      </Button>
      <Box aria-live="polite">
        {outcome === 'copied' && <Box component="p" sx={hint}>{LINK_COPIED}</Box>}
        {outcome === 'not-copied' && (
          <Box sx={{ ...message, ...TONES.notice, mt: '0.75rem' }}>
            <Box component="p" sx={{ m: 0 }}>{LINK_NOT_COPIED}</Box>
            <Box component="p" sx={{ m: '0.375rem 0 0', overflowWrap: 'anywhere', userSelect: 'all' }}>{link}</Box>
          </Box>
        )}
      </Box>
    </div>
  );
}
