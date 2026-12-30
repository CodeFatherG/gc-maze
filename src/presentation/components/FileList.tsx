// Everything in the full download. Each file can also be saved on its own: a part by its link, and what was made for the Maker by a button.
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import { PARTS_DIR } from '../../domain/print-kit/index.ts';
import { NO_MIXING, type GiftBoxItem, type MadeFile, type PartItem } from '../../domain/maker-session/index.ts';
import Swatch from './Swatch.tsx';
import { c, hint, outlined, partLink, small } from './styles.ts';

/** What the button for each file is called. */
const SAVE: Record<MadeFile, string> = {
  project: 'Download print project (3MF)', drawer: 'Download card drawer', sheet: 'Download solution sheet', notes: 'Download print notes',
  licence: 'Download licence',
};

const plainList = { listStyle: 'none', m: 0, p: 0 };

function Part({ name, file, colour, note }: PartItem) {
  return (
    <Box component="li" sx={{ display: 'flex', alignItems: 'center', gap: '0.75rem', py: '0.25rem' }}>
      <Swatch colour={colour} />
      <Box component="span" sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        <Link href={PARTS_DIR + file} download={file} sx={partLink}>{name}</Link>
        <Box component="span" sx={small}>{note}</Box>
      </Box>
    </Box>
  );
}

/** `onPrint` prints the solution sheet, or is null while there is none. `projectSays` tells how the project asked for alone is going. */
export default function FileList({ items, onSave, onPrint, projectSays }: {
  items: readonly GiftBoxItem[]; onSave: (which: MadeFile) => void; onPrint: (() => void) | null; projectSays: ReactNode;
}) {
  return (
    <Box component="ul" aria-label="In this download" sx={{ ...plainList, fontSize: '0.9375rem' }}>
      {items.map(({ name, detail, saves, parts }) => (
        <Box component="li" key={name} sx={{ py: '0.25rem', borderTop: '1px solid', borderColor: c('pine.border') }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: '0.75rem' }}>
            <Box component="span" sx={{ flex: '1 1 12rem', minWidth: 0, overflowWrap: 'anywhere' }}>
              {saves ? (
                <Link component="button" type="button" aria-label={SAVE[saves]} onClick={() => onSave(saves)}
                  sx={{ ...partLink, textAlign: 'left', verticalAlign: 'baseline' }}>
                  {name}
                </Link>
              ) : (
                <Box component="strong" sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 44 }}>{name}</Box>
              )}
              {detail && ` · ${detail}`}
            </Box>
            {saves === 'sheet' && (
              <Button variant="outlined" aria-label="Print solution sheet" disabled={!onPrint} onClick={() => onPrint?.()}
                sx={{ ...outlined, minHeight: 44, bgcolor: 'background.paper', color: 'primary.main' }}>
                Print
              </Button>
            )}
          </Box>
          {saves === 'project' && projectSays}
          {name === 'Box parts' && (
            <Box component="p" sx={{ ...hint, mt: 0 }}>Print these once. A new maze of the same kind needs only a new drawer. {NO_MIXING}</Box>
          )}
          {parts && <Box component="ul" aria-label={name} sx={plainList}>{parts.map((part) => <Part key={part.file} {...part} />)}</Box>}
        </Box>
      ))}
    </Box>
  );
}
