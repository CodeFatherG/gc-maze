// The MUI theme: Pine & Ribbon colours as CSS variables, light by default and dark when the device is,
// plus the few defaults that keep MUI looking like the agreed design (no ripples, no animations,
// a 3 px focus ring on everything focusable).
import { createTheme } from '@mui/material/styles';
import { TOKENS, ROLES } from './tokens.js';

export const PHONE = '(max-width: 40rem)';
export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const PINE_KEYS = ['sunken', 'border', 'borderControl', 'text2', 'okBg', 'okText', 'ribbon', 'shadow'];

function palette(t) {
  const pine = Object.fromEntries(PINE_KEYS.map((k) => [k, t[k]]));
  for (const [role, token] of Object.entries(ROLES)) pine[role] = t[token];
  return {
    primary: { main: t.primary, dark: t.primaryHover, light: t.primaryHover, contrastText: t.onPrimary },
    background: { default: t.bg, paper: t.surface },
    text: { primary: t.text, secondary: t.textMuted },
    divider: t.border,
    notice: { bg: t.noticeBg, text: t.noticeText, border: t.noticeBorder },
    problem: { bg: t.dangerBg, text: t.dangerText, border: t.dangerBorder },
    pine,
  };
}

/** A focus ring (3 px, 2 px gap) in the theme's focus colour. */
export const ring = (theme) => ({
  outline: `3px solid ${theme.vars.palette.pine.focusRing}`,
  outlineOffset: '2px',
});

export function buildTheme(tokens = TOKENS) {
  return createTheme({
    cssVariables: { colorSchemeSelector: 'media' },
    colorSchemes: { light: { palette: palette(tokens.light) }, dark: { palette: palette(tokens.dark) } },
    typography: {
      fontFamily: FONT,
      body1: { fontSize: '1rem', lineHeight: 1.45, letterSpacing: 0 },
      body2: { fontSize: '1rem', lineHeight: 1.45, letterSpacing: 0 },
      button: { textTransform: 'none', letterSpacing: 0 },
    },
    components: {
      MuiButtonBase: { defaultProps: { disableRipple: true } },
      MuiPaper: { defaultProps: { elevation: 0 } },
      // MUI's own input style removes the outline on focus; put the ring back.
      MuiInputBase: { styleOverrides: { input: ({ theme }) => ({ '&:focus-visible': ring(theme) }) } },
      MuiCollapse: { defaultProps: { timeout: 0 } },
      MuiAccordion: { defaultProps: { slotProps: { transition: { timeout: 0 } } } },
      MuiCssBaseline: {
        styleOverrides: (theme) => ({
          body: { lineHeight: 1.45 },
          // One focus ring for every control; an input drawn by its label rings the label instead.
          'a:focus-visible, button:focus-visible, input:focus-visible, .Mui-focusVisible:not(.MuiCheckbox-root):not(.MuiRadio-root)':
            ring(theme),
          'input[type="checkbox"], input[type="radio"]': { '&:focus-visible': { outline: 'none' } },
          '[hidden]': { display: 'none !important' },
        }),
      },
    },
  });
}
