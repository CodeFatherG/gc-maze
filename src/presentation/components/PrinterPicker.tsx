// Step 4: the Maker's printer, if they want a print project for it. They find it by typing any part of its name.
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import FormLabel from '@mui/material/FormLabel';
import OutlinedInput from '@mui/material/OutlinedInput';
import type { Theme } from '@mui/material/styles';
import { c, hint, label } from './styles.ts';
import { PRINTER_LABEL, PRINTER_NOT_LISTED, printerHint } from '../../domain/maker-session/index.ts';
import { findPrinters, PRINTERS, type Printer } from '../../domain/print-kit/index.ts';

const HINT = 'printer-hint';

const field = {
  borderRadius: '8px', bgcolor: 'background.paper', color: 'text.primary',
  '&&.MuiOutlinedInput-root': { p: 0 },
  '&&.MuiOutlinedInput-root .MuiAutocomplete-input': {
    // As wide as the field, so the focus ring goes round all of it; the text stops short of the clear button and the arrow.
    height: 48, p: '0 84px 0 0.875rem', boxSizing: 'border-box', textOverflow: 'ellipsis',
    '&::placeholder': { color: 'text.secondary', opacity: 1 },
  },
  '& .MuiOutlinedInput-notchedOutline, &:hover .MuiOutlinedInput-notchedOutline, &.Mui-focused .MuiOutlinedInput-notchedOutline':
    { borderColor: c('pine.fieldBorder'), borderWidth: '1px' },
  // Always there to press, not only under a mouse.
  '&& .MuiAutocomplete-clearIndicator': { visibility: 'visible', width: 44, height: 44, m: 0, color: 'text.primary' },
  '&& .MuiAutocomplete-endAdornment': { right: 36, top: '50%', transform: 'translateY(-50%)' },
};

/** Only a picture: pressing it presses the field, which opens the list. */
const arrow = (
  <Box component="svg" aria-hidden="true" viewBox="0 0 24 24"
    sx={{ position: 'absolute', right: 12, width: 20, height: 20, pointerEvents: 'none', fill: 'none', stroke: 'currentColor', strokeWidth: 2 }}>
    <path d="m6 9 6 6 6-6" />
  </Box>
);

export default function PrinterPicker({ printer, onChoose }: { printer: Printer | null; onChoose: (printer: Printer | null) => void }) {
  return (
    <Box sx={{ mb: '1.25rem' }}>
      <FormLabel id="printer-label" htmlFor="printer" sx={label}>{PRINTER_LABEL}</FormLabel>
      <Autocomplete
        id="printer"
        fullWidth
        options={PRINTERS}
        value={printer}
        onChange={(_, chosen) => onChoose(chosen)}
        getOptionLabel={({ name }) => name}
        groupBy={({ brand }) => brand}
        filterOptions={(_, { inputValue }) => [...findPrinters(inputValue)]}
        noOptionsText={<span role="status">{PRINTER_NOT_LISTED}</span>}
        autoHighlight
        forcePopupIcon={false}
        clearText="Clear printer"
        renderInput={({ slotProps: { input: { startAdornment: _, endAdornment, ...input }, htmlInput } }) => (
          <OutlinedInput
            {...input}
            fullWidth
            placeholder="---"
            endAdornment={<>{endAdornment}{arrow}</>}
            slotProps={{ input: { ...htmlInput, 'aria-describedby': HINT } }}
            sx={field}
          />
        )}
        slotProps={{
          paper: { sx: { border: '1px solid', borderColor: c('pine.fieldBorder'), borderRadius: '8px', backgroundImage: 'none' } },
          listbox: {
            sx: {
              '& .MuiAutocomplete-option.MuiAutocomplete-option': { minHeight: 44, py: '0.5rem' },
              // The one Enter picks. MUI's own grey is too faint to tell.
              '& .MuiAutocomplete-option.Mui-focused': { boxShadow: (theme: Theme) => `inset 4px 0 0 ${theme.vars.palette.primary.main}` },
              '& .MuiAutocomplete-groupLabel': { bgcolor: c('pine.sunken'), color: c('pine.text2'), fontWeight: 700, lineHeight: 1.45, py: '0.5rem' },
            },
          },
        }}
      />
      <Box component="p" id={HINT} aria-live="polite" sx={hint}>{printerHint(printer)}</Box>
    </Box>
  );
}
