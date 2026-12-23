// Pine & Ribbon: the agreed colours (wireframes, Theme artboard). The one place they are defined.
// Light is the default; dark follows the device.
export const TOKENS = Object.freeze({
  light: Object.freeze({
    bg: '#FAF8F3',
    surface: '#FFFFFF',
    sunken: '#F2EEE5',
    border: '#E5DFD2', // decorative edges only
    borderControl: '#8C8576', // input and button edges: >= 3:1 on bg, surface, sunken (WCAG 1.4.11)
    text: '#1E1B16',
    text2: '#3D3930',
    textMuted: '#6B6558',
    primary: '#1F6A46', // main buttons, focus ring, chosen ring
    primaryHover: '#17543A',
    onPrimary: '#FFFFFF',
    okBg: '#E8F2EC',
    okText: '#17543A',
    dangerBg: '#FCECEA',
    dangerText: '#922520',
    dangerBorder: '#F4C4BE',
    noticeBg: '#FDF5E1',
    noticeText: '#6E4F06',
    noticeBorder: '#F2DFA9',
    ribbon: '#B8322A', // red parts only
    snow: '#FFFFFF', // white parts only
    shadow: 'rgba(30, 27, 22, 0.08)',
  }),
  dark: Object.freeze({
    bg: '#14130F',
    surface: '#1E1C17',
    sunken: '#27241E',
    border: '#38342B',
    borderControl: '#7A7366',
    text: '#F3EFE6',
    text2: '#D9D3C6',
    textMuted: '#B2AB9C',
    primary: '#4FAE7E',
    primaryHover: '#6CC495',
    onPrimary: '#0D1F15',
    okBg: '#1B3326',
    okText: '#8FD4AE',
    dangerBg: '#3A1D1A',
    dangerText: '#F07A6E',
    dangerBorder: '#5A1612',
    noticeBg: '#33290F',
    noticeText: '#E6B941',
    noticeBorder: '#8E6609',
    ribbon: '#D6453A',
    snow: '#F3EFE6',
    shadow: 'rgba(0, 0, 0, 0.4)',
  }),
});

/** Which token each themed part takes its colour from (the contrast checks read these). */
export const ROLES = Object.freeze({
  fieldBorder: 'borderControl',
  focusRing: 'primary',
  chosenBow: 'primary',
  bowFocusRing: 'primary',
});
