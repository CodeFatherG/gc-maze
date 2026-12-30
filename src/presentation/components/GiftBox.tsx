// Your gift box: a printer to pick if the Maker wants a print project, every file in the full download, the extras, a picture of the present
// put together, and the whole of it in one download.
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Extras from './Extras.tsx';
import FileList, { held } from './FileList.tsx';
import PresentView from './PresentView.tsx';
import PrinterPicker from './PrinterPicker.tsx';
import { PHONE, TONES, c, hint, message } from './styles.ts';
import {
  bundleFileName, GETTING_FILES, giftBoxContents, HELD_FOR_ENGRAVING, HELD_FOR_NAME,
  NAME_STOPPED_DOWNLOAD, PARTS_NOT_LOADED, PROJECT_ALONE_NOT_MADE, PROJECT_NOT_MADE, seedInWords, type FileKind,
  type MadeFile, type RunResult,
} from '../../domain/maker-session/index.ts';
import type { DownloadState, GiftBoxDownloads } from '../hooks/useGiftBox.ts';
import { usePrintSheet } from '../hooks/usePrintSheet.ts';
import type { TagName } from '../hooks/useTagName.ts';
import type { Base, Bow, Extra, PresentColours, Printer } from '../../domain/print-kit/index.ts';

const button = {
  minHeight: 56, mt: '1.25rem', px: '1.5rem', border: '2px solid', borderColor: 'primary.main', borderRadius: '12px',
  fontSize: '1.0625rem', fontWeight: 700, lineHeight: 1.45, transition: 'none',
  '&:hover': { bgcolor: 'primary.dark', borderColor: 'primary.dark' },
  // Off, but it can still be reached and read.
  '&[aria-disabled="true"]': { bgcolor: c('pine.sunken'), borderColor: c('pine.border'), color: c('pine.text2'), cursor: 'default' },
  [PHONE]: { width: '100%' },
};

/** How a download is going, beside what was pressed. */
function Going({ state, projectFailed = '' }: { state: DownloadState; projectFailed?: string }) {
  const failure = { idle: null, loading: null, failed: PARTS_NOT_LOADED, 'project failed': projectFailed, 'name not engraved': NAME_STOPPED_DOWNLOAD }[state];
  return (
    <Box aria-live="polite">
      {state === 'loading' && <Box component="p" sx={{ ...hint, m: '0.5rem 0' }}>{GETTING_FILES}</Box>}
      {failure && <Box component="p" sx={{ ...message, ...TONES.problem, my: '0.5rem' }}>{failure}</Box>}
    </Box>
  );
}

/** `result`: the maze whose drawer passed its fit tests, or null while there is none. `onSave` saves its drawer or solution sheet. */
export default function GiftBox({
  result, bow, base, tagName, extras, onChooseExtras, colours, printer, onChoosePrinter, drawer, sheetUrl, onSave, downloads: { states, download },
}: {
  result: RunResult | null; bow: Bow; base: Base; tagName: TagName; extras: readonly Extra[]; onChooseExtras: (extras: readonly Extra[]) => void;
  colours: PresentColours; printer: Printer | null; onChoosePrinter: (printer: Printer | null) => void; drawer: ArrayBuffer | null;
  sheetUrl: string | null; onSave: (kind: FileKind) => void; downloads: GiftBoxDownloads;
}) {
  const [print, sheet] = usePrintSheet(sheetUrl, result ? `Solution sheet for seed ${seedInWords(result.seedUsed, result.mazeKind)}` : 'Solution sheet');
  const { tag, shown, state: { is: name } } = tagName;
  /** Why the files that hold the tag can't be saved now, or null when they can. While a name is being engraved they can: they wait for it. */
  const waiting = name === 'refused' ? HELD_FOR_NAME : name === 'failed' ? HELD_FOR_ENGRAVING : null;
  const heldBy = waiting && 'held-for-name';
  const downloadWithTag = (which: 'zip' | 'project' | 'tag') => {
    if (!waiting) download(which);
  };
  const save = (which: MadeFile) => {
    if (which === 'drawer') onSave('stl');
    else if (which === 'sheet') onSave('png');
    else if (which === 'project') downloadWithTag(which);
    else download(which);
  };
  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '1.5rem', [PHONE]: { gap: '1rem' } }}>
        {result && (
          <Box sx={{ flex: '1 1 20rem', minWidth: 0 }}>
            <PrinterPicker printer={printer} onChoose={onChoosePrinter} />
            <Box component="p" sx={{ ...hint, m: '0 0 0.5rem' }}>Press a file to download only that file.</Box>
            {waiting && <Box component="p" id="held-for-name" sx={{ ...message, ...TONES.notice, my: '0.5rem' }}>{waiting}</Box>}
            <FileList onSave={save} onPrint={sheetUrl ? print : null}
              items={giftBoxContents({ seed: result.seedUsed, labelStyle: result.labelStyle, bow, base, tag, extras, printer, colours })}
              projectSays={<Going state={states.project} projectFailed={PROJECT_ALONE_NOT_MADE} />} heldBy={heldBy}
              tagFile={{ onSave: () => downloadWithTag('tag'), says: <Going state={states.tag} /> }} />
            <Extras chosen={extras} colours={colours} onChoose={onChooseExtras} />
          </Box>
        )}
        <PresentView seed={result?.seedUsed ?? 0} drawer={drawer} bow={bow} base={base} tag={shown} extras={extras} colours={colours} />
      </Box>
      {result && (
        <>
          <Button variant="contained" disableElevation {...held(heldBy)} onClick={() => downloadWithTag('zip')} sx={button}>Download everything (.zip)</Button>
          <Box component="p" sx={{ ...hint, overflowWrap: 'anywhere' }}>{bundleFileName(result.seedUsed, result.mazeKind)}</Box>
          <Going state={states.zip} projectFailed={PROJECT_NOT_MADE} />
        </>
      )}
      {sheet}
    </>
  );
}
