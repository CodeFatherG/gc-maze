// Your gift box: a printer to pick if the Maker wants a print project, every file in the full download, the extras, a picture of the present
// put together, and the whole of it in one download.
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Extras from './Extras.tsx';
import FileList from './FileList.tsx';
import PresentView from './PresentView.tsx';
import PrinterPicker from './PrinterPicker.tsx';
import { PHONE, TONES, hint, message } from './styles.ts';
import {
  bundleFileName, GETTING_FILES, giftBoxContents, PARTS_NOT_LOADED, PROJECT_ALONE_NOT_MADE, PROJECT_NOT_MADE, seedInWords, type FileKind,
  type MadeFile, type RunResult,
} from '../../domain/maker-session/index.ts';
import type { DownloadState, GiftBoxDownloads } from '../hooks/useGiftBox.ts';
import { usePrintSheet } from '../hooks/usePrintSheet.ts';
import type { Base, Bow, Extra, PresentColours, Printer, Tag } from '../../domain/print-kit/index.ts';

const button = {
  minHeight: 56, mt: '1.25rem', px: '1.5rem', border: '2px solid', borderColor: 'primary.main', borderRadius: '12px',
  fontSize: '1.0625rem', fontWeight: 700, lineHeight: 1.45, transition: 'none',
  '&:hover': { bgcolor: 'primary.dark', borderColor: 'primary.dark' },
  [PHONE]: { width: '100%' },
};

/** How a download is going, beside what was pressed. */
function Going({ state, projectFailed }: { state: DownloadState; projectFailed: string }) {
  return (
    <Box aria-live="polite">
      {state === 'loading' && <Box component="p" sx={{ ...hint, m: '0.5rem 0' }}>{GETTING_FILES}</Box>}
      {(state === 'failed' || state === 'project failed') && (
        <Box component="p" sx={{ ...message, ...TONES.problem, my: '0.5rem' }}>{state === 'failed' ? PARTS_NOT_LOADED : projectFailed}</Box>
      )}
    </Box>
  );
}

/** `result`: the maze whose drawer passed its fit tests, or null while there is none. `onSave` saves its drawer or solution sheet. */
export default function GiftBox({
  result, bow, base, tag, extras, onChooseExtras, colours, printer, onChoosePrinter, drawer, sheetUrl, onSave, downloads: { states, download },
}: {
  result: RunResult | null; bow: Bow; base: Base; tag: Tag; extras: readonly Extra[]; onChooseExtras: (extras: readonly Extra[]) => void;
  colours: PresentColours; printer: Printer | null; onChoosePrinter: (printer: Printer | null) => void; drawer: ArrayBuffer | null;
  sheetUrl: string | null; onSave: (kind: FileKind) => void; downloads: GiftBoxDownloads;
}) {
  const [print, sheet] = usePrintSheet(sheetUrl, result ? `Solution sheet for seed ${seedInWords(result.seedUsed, result.mazeKind)}` : 'Solution sheet');
  const save = (which: MadeFile) => {
    if (which === 'drawer') onSave('stl');
    else if (which === 'sheet') onSave('png');
    else download(which);
  };
  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '1.5rem', [PHONE]: { gap: '1rem' } }}>
        {result && (
          <Box sx={{ flex: '1 1 20rem', minWidth: 0 }}>
            <PrinterPicker printer={printer} onChoose={onChoosePrinter} />
            <Box component="p" sx={{ ...hint, m: '0 0 0.5rem' }}>Press a file to download only that file.</Box>
            <FileList onSave={save} onPrint={sheetUrl ? print : null}
              items={giftBoxContents({ seed: result.seedUsed, labelStyle: result.labelStyle, bow, base, tag, extras, printer, colours })}
              projectSays={<Going state={states.project} projectFailed={PROJECT_ALONE_NOT_MADE} />} />
            <Extras chosen={extras} colours={colours} onChoose={onChooseExtras} />
          </Box>
        )}
        <PresentView seed={result?.seedUsed ?? 0} drawer={drawer} bow={bow} base={base} tag={tag} extras={extras} colours={colours} />
      </Box>
      {result && (
        <>
          <Button variant="contained" disableElevation onClick={() => download('zip')} sx={button}>Download everything (.zip)</Button>
          <Box component="p" sx={{ ...hint, overflowWrap: 'anywhere' }}>{bundleFileName(result.seedUsed, result.mazeKind)}</Box>
          <Going state={states.zip} projectFailed={PROJECT_NOT_MADE} />
        </>
      )}
      {sheet}
    </>
  );
}
