// Step 4: the whole gift box in one download, with a printer to pick if the Maker wants a print project, a list of what it holds and
// a picture of it put together, or why there is nothing to download yet.
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import StepHeading from './StepHeading.tsx';
import PresentView from './PresentView.tsx';
import PrinterPicker from './PrinterPicker.tsx';
import { PHONE, TONES, c, card, hint, message } from './styles.ts';
import {
  bundleFileName, GETTING_FILES, giftBoxContents, PARTS_NOT_LOADED, PROJECT_NOT_MADE, whyNoDownload, type RunState,
} from '../../domain/maker-session/index.ts';
import type { GiftBoxState } from '../hooks/useGiftBox.ts';
import type { Base, Bow, Extra, PresentColours, Printer, Tag } from '../../domain/print-kit/index.ts';

const button = {
  minHeight: 56, px: '1.5rem', border: '2px solid', borderColor: 'primary.main', borderRadius: '12px',
  fontSize: '1.0625rem', fontWeight: 700, lineHeight: 1.45, transition: 'none',
  '&:hover': { bgcolor: 'primary.dark', borderColor: 'primary.dark' },
  [PHONE]: { width: '100%' },
};
const off = { bgcolor: c('pine.sunken'), color: c('pine.text2'), border: '2px dashed', borderColor: c('pine.fieldBorder'), cursor: 'default' };

const REASON = 'download-reason';

export default function DownloadStep({
  run, bow, base, tag, extras, colours, printer, onChoosePrinter, drawer, state, onDownload,
}: {
  run: RunState; bow: Bow; base: Base; tag: Tag; extras: readonly Extra[]; colours: PresentColours;
  printer: Printer | null; onChoosePrinter: (printer: Printer | null) => void;
  drawer: ArrayBuffer | null; state: GiftBoxState; onDownload: () => void;
}) {
  const reason = whyNoDownload(run);
  const { result } = run;
  return (
    <Card component="section" id="step-download" aria-labelledby="step-download-title"
      sx={{ ...card, mt: '1.5rem', border: '2px solid', borderColor: 'primary.main', scrollMarginTop: '1rem',
        [PHONE]: { ...card[PHONE], mt: '1rem', scrollMarginTop: '0.5rem' } }}>
      <StepHeading id="step-download-title" n="4" sx={{ fontSize: '1.5rem', mb: '0.75rem', [PHONE]: { fontSize: 'min(1.25rem, 11vw)' } }}>
        Download your gift box
      </StepHeading>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', [PHONE]: { gap: '1rem' } }}>
        <Box sx={{ flex: '1 1 20rem', minWidth: 0 }}>
          {reason === null && result ? (
            <>
              <PrinterPicker printer={printer} onChoose={onChoosePrinter} />
              <Box component="ul" aria-label="In this download"
                sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: '0.625rem', fontSize: '0.9375rem' }}>
                {giftBoxContents(result.seedUsed, result.labelStyle, bow, base, tag, printer, extras).map(({ name, detail }) => (
                  <Box component="li" key={name} sx={{ display: 'flex', gap: '0.5rem' }}>
                    <Box component="span" aria-hidden="true" sx={{ color: 'primary.main', fontWeight: 700 }}>✓</Box>
                    <Box component="span" sx={{ overflowWrap: 'anywhere' }}><strong>{name}</strong>{` · ${detail}`}</Box>
                  </Box>
                ))}
              </Box>
              <Box component="p" sx={{ ...hint, m: '0.75rem 0 0', overflowWrap: 'anywhere' }}>{bundleFileName(result.seedUsed, result.mazeKind)}</Box>
            </>
          ) : (
            <Box component="p" id={REASON} sx={{ m: 0, color: c('pine.text2') }}>{reason}</Box>
          )}
          {/* Off is aria-disabled, not disabled, so a keyboard or screen reader still reaches the button and its reason. */}
          <Button variant="contained" disableElevation onClick={() => { if (reason === null) onDownload(); }}
            aria-disabled={reason !== null || undefined} aria-describedby={reason !== null ? REASON : undefined}
            sx={{ ...button, mt: '1rem', ...(reason !== null && { ...off, '&:hover': off }) }}>
            Download everything (.zip)
          </Button>
          <Box aria-live="polite">
            {state === 'loading' && <Box component="p" sx={{ ...hint, m: '0.75rem 0 0' }}>{GETTING_FILES}</Box>}
            {(state === 'failed' || state === 'project failed') && (
              <Box component="p" sx={{ ...message, ...TONES.problem, mt: '0.75rem' }}>
                {state === 'failed' ? PARTS_NOT_LOADED : PROJECT_NOT_MADE}
              </Box>
            )}
          </Box>
        </Box>
        <PresentView seed={result?.seedUsed ?? 0} drawer={drawer} bow={bow} base={base} tag={tag} extras={extras} colours={colours} />
      </Box>
    </Card>
  );
}
