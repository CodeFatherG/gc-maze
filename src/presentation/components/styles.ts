// Shared sx pieces: colours come from the theme's CSS variables, so light and dark follow the device.
import type { SxProps, Theme } from '@mui/material/styles';
import type { PineKey, StatusColours } from '../theme/theme.ts';

/** A plain sx style object (not a list or a function), so it can be spread into another. */
export type SxObject = Exclude<SxProps<Theme>, ReadonlyArray<unknown> | ((theme: Theme) => unknown)>;

/** A palette colour's path: a Pine & Ribbon colour, or part of a notice or problem message. */
export type PalettePath = `pine.${PineKey}` | `${'notice' | 'problem'}.${keyof StatusColours}`;
/** The phone breakpoint: one definition, as a media query and as an sx key. */
export const PHONE_QUERY = '(max-width: 40rem)';
export const PHONE = `@media ${PHONE_QUERY}`;
/** A phone short of room for its text: from 320 px wide, only larger text gets here. */
export const TIGHT_PHONE = '@media (max-width: 18.49rem)';
/** The space at the sides of a phone's page and cards. It doesn't grow with the text, which needs the room. */
export const PHONE_SIDE = 'min(1rem, 16px)';
export const PHONE_CARD_SIDE = 'min(1.125rem, 18px)';
export const BAR_HEIGHT = '5.5rem';

/** A palette colour by path, e.g. c('pine.text2'), as a CSS variable. */
export const c =
  (path: PalettePath) =>
  (theme: Theme): string =>
    // The path type allows only real palette entries, so the walk always ends on a colour string.
    path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], theme.vars.palette) as string;

export const card = {
  bgcolor: 'background.paper',
  border: '1px solid',
  borderColor: c('pine.border'),
  borderRadius: '16px',
  p: '1.5rem',
  overflow: 'visible',
  [PHONE]: { p: `1.125rem ${PHONE_CARD_SIDE}` },
};

export const hint = { m: '0.375rem 0 0', fontSize: '0.8125rem', lineHeight: 1.45, color: 'text.secondary' };

/** The name above a field or a choice. */
export const label = {
  display: 'block', fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.45, mb: '0.5rem',
  color: 'text.primary', '&.Mui-focused': { color: 'text.primary' },
};

export const stepHeading = {
  display: 'flex',
  alignItems: 'center',
  gap: 'min(0.625rem, 10px)',
  m: '0 0 1.25rem',
  fontSize: '1.25rem',
  fontWeight: 700,
  lineHeight: 1.45,
};

// A colour's code or a file's name is too long for a small phone with large text, so it may break anywhere.
export const partLink = { overflowWrap: 'anywhere', display: 'inline-flex', alignItems: 'center', minWidth: 44, minHeight: 44, fontWeight: 700, fontSize: '0.9375rem' };
export const small = { display: 'block', overflowWrap: 'anywhere', fontSize: '0.8125rem', color: 'text.secondary' };

/** A heading inside a section. */
export const smallHeading = { m: '0 0 0.5rem', fontSize: '1rem', fontWeight: 700, lineHeight: 1.45 };

/** An outlined button. */
export const outlined = {
  minHeight: 48, px: '1.25rem', border: '2px solid', borderColor: 'primary.main', borderRadius: '12px',
  fontWeight: 700, lineHeight: 1.45, transition: 'none',
  '&:hover': { borderColor: 'primary.dark' },
  '&.Mui-disabled': { opacity: 0.6, borderColor: 'primary.main' },
};

/** A message to the Maker, in an MUI Alert; its colours are its tone's. */
export const message = {
  m: 0, border: '1px solid transparent', borderRadius: '10px', p: '0.75rem 0.875rem', fontSize: '0.9375rem',
  lineHeight: 1.45, display: 'block', '& .MuiAlert-message': { p: 0, overflow: 'visible' },
};
export const TONES: Record<'notice' | 'problem', SxObject> = {
  notice: { bgcolor: c('notice.bg'), color: c('notice.text'), borderColor: c('notice.border') },
  problem: { bgcolor: c('problem.bg'), color: c('problem.text'), borderColor: c('problem.border') },
};

export const visuallyHidden = {
  position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap',
};
