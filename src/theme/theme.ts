// The MUI theme: Pine & Ribbon colours as CSS variables, light by default and dark when the device is,
// plus the few defaults that keep MUI looking like the agreed design (no ripples, no animations,
// a 3 px focus ring on everything focusable).
import { createTheme, type PaletteOptions, type Theme } from '@mui/material/styles';
import { TOKENS, ROLES } from './tokens.ts';

/** One set of colour tokens (light or dark). */
export type TokenSet = Record<keyof typeof TOKENS.light, string>;
export interface Tokens {
  light: TokenSet;
  dark: TokenSet;
}

/** The colours of a notice or problem message. */
export interface StatusColours {
  bg: string;
  text: string;
  border: string;
}

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const PINE_KEYS = ['sunken', 'border', 'borderControl', 'text2', 'okBg', 'okText', 'ribbon', 'shadow'] as const;

/** The Pine & Ribbon colours MUI's palette lacks, by name, and the themed parts' colours by role. */
export type PineKey = (typeof PINE_KEYS)[number] | keyof typeof ROLES;

declare module '@mui/material/styles' {
  // The theme is always built with CSS variables, so theme.vars is always there.
  interface CssThemeVariables {
    enabled: true;
  }
  interface Palette {
    notice: StatusColours;
    problem: StatusColours;
    pine: Record<PineKey, string>;
  }
  interface PaletteOptions {
    notice?: StatusColours;
    problem?: StatusColours;
    pine?: Record<PineKey, string>;
  }
}

function palette(t: TokenSet): PaletteOptions {
  // Object.fromEntries loses the key names; both lists come from the typed tables above.
  const pine = {
    ...Object.fromEntries(PINE_KEYS.map((k) => [k, t[k]])),
    ...Object.fromEntries(Object.entries(ROLES).map(([role, token]) => [role, t[token]])),
  } as Record<PineKey, string>;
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
export const ring = (theme: Theme) => ({
  outline: `3px solid ${theme.vars.palette.pine.focusRing}`,
  outlineOffset: '2px',
});

export function buildTheme(tokens: Tokens = TOKENS): Theme {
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
