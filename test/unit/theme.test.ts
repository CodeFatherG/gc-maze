// The MUI theme is built from the Pine & Ribbon tokens, in light and dark, with the device's own fonts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOKENS, ROLES } from '../../src/presentation/theme/tokens.ts';
import { buildTheme } from '../../src/presentation/theme/theme.ts';

const theme = buildTheme();

test('each colour scheme carries its tokens', () => {
  for (const mode of ['light', 'dark'] as const) {
    const t = TOKENS[mode];
    const p = theme.colorSchemes[mode]!.palette; // both schemes are built
    assert.equal(p.primary.main, t.primary, `${mode} primary`);
    assert.equal(p.primary.dark, t.primaryHover, `${mode} primary hover`);
    assert.equal(p.primary.contrastText, t.onPrimary, `${mode} on primary`);
    assert.equal(p.background.default, t.bg, `${mode} page`);
    assert.equal(p.background.paper, t.surface, `${mode} card`);
    assert.equal(p.text.primary, t.text, `${mode} text`);
    assert.equal(p.text.secondary, t.textMuted, `${mode} muted text`);
    assert.deepEqual(p.notice, { bg: t.noticeBg, text: t.noticeText, border: t.noticeBorder }, `${mode} notice`);
    assert.deepEqual(p.problem, { bg: t.dangerBg, text: t.dangerText, border: t.dangerBorder }, `${mode} problem`);
    for (const key of ['sunken', 'border', 'borderControl', 'text2', 'okBg', 'okText', 'ribbon', 'shadow'] as const) {
      assert.equal(p.pine[key], t[key], `${mode} pine.${key}`);
    }
  }
});

test('themed parts take their colours from their roles', () => {
  for (const mode of ['light', 'dark'] as const) {
    for (const [role, token] of Object.entries(ROLES)) {
      assert.equal(theme.colorSchemes[mode]!.palette.pine[role as keyof typeof ROLES], TOKENS[mode][token], `${mode} ${role}`);
    }
  }
});

test('type uses the device fonts, no web font', () => {
  const font = theme.typography.fontFamily ?? '';
  assert.match(font, /^system-ui,/);
  assert.doesNotMatch(font, /url\(|@import/);
});

test('dark mode follows the device through CSS', () => {
  const css = JSON.stringify(theme.generateStyleSheets());
  assert.match(css, /prefers-color-scheme: dark/);
});
