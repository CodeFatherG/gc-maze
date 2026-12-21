// WCAG 2.2 SC 1.4.11 (non-text contrast) and 1.4.3 (text contrast): form-control borders, focus
// indicators and theme text colours need 3:1 / 4.5:1 against what they sit on, in light and dark mode.
// Reads the real stylesheet so a colour change can't regress silently.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../../site/style.css', import.meta.url), 'utf8');
const DARK_AT = css.indexOf('@media (prefers-color-scheme: dark)');
assert.ok(DARK_AT > 0, 'the stylesheet has a dark-mode block');
const tokens = (text) =>
  Object.fromEntries([...text.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
const LIGHT = tokens(css.slice(0, DARK_AT));
const DARK = { ...LIGHT, ...tokens(css.slice(DARK_AT, css.indexOf('\n}\n', DARK_AT))) };
const MODES = { light: LIGHT, dark: DARK };

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** The colour a rule gives a property, resolved against one mode's tokens. */
function colourIn(selector, property, vars) {
  const block = css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  assert.ok(block, `rule for ${selector}`);
  const value = block[1].match(new RegExp(`${property}:[^;]*?(var\\(--[\\w-]+\\)|#[0-9a-fA-F]{6})`));
  assert.ok(value, `${property} colour in ${selector}`);
  return value[1].startsWith('var(') ? vars[value[1].slice(6, -1)] : value[1];
}

test('text input border is distinguishable (>= 3:1 against page and field)', () => {
  for (const [mode, vars] of Object.entries(MODES)) {
    const border = colourIn('input[type="text"]', 'border', vars);
    assert.ok(contrast(border, vars.bg) >= 3, `${mode} vs page ${contrast(border, vars.bg).toFixed(2)}`);
    assert.ok(contrast(border, vars.surface) >= 3, `${mode} vs field ${contrast(border, vars.surface).toFixed(2)}`);
  }
});

test('keyboard focus outline is distinguishable (>= 3:1 against the page)', () => {
  for (const [mode, vars] of Object.entries(MODES)) {
    const outline = colourIn('button:focus-visible, input:focus-visible, a:focus-visible', 'outline', vars);
    assert.ok(contrast(outline, vars.bg) >= 3, `${mode} vs page ${contrast(outline, vars.bg).toFixed(2)}`);
    assert.ok(contrast(outline, vars.surface) >= 3, `${mode} vs card ${contrast(outline, vars.surface).toFixed(2)}`);
  }
});

test('chosen bow card border is distinguishable (>= 3:1 against page and card)', () => {
  for (const [mode, vars] of Object.entries(MODES)) {
    const border = colourIn('.bow:has(:checked)', 'border-color', vars);
    assert.ok(contrast(border, vars.bg) >= 3, `${mode} vs page ${contrast(border, vars.bg).toFixed(2)}`);
    assert.ok(contrast(border, vars.surface) >= 3, `${mode} vs card ${contrast(border, vars.surface).toFixed(2)}`);
  }
});

test('bow card focus outline is distinguishable (>= 3:1 against the page)', () => {
  for (const [mode, vars] of Object.entries(MODES)) {
    const outline = colourIn('.bow:has(:focus-visible)', 'outline', vars);
    assert.ok(contrast(outline, vars.bg) >= 3, `${mode} vs page ${contrast(outline, vars.bg).toFixed(2)}`);
    assert.ok(contrast(outline, vars.surface) >= 3, `${mode} vs card ${contrast(outline, vars.surface).toFixed(2)}`);
  }
});

test('bow print warnings are readable text (>= 4.5:1 on the page)', () => {
  for (const [mode, vars] of Object.entries(MODES)) {
    const colour = colourIn('.bow-notes', 'color', vars);
    for (const ground of ['bg', 'surface', 'sunken']) {
      assert.ok(contrast(colour, vars[ground]) >= 4.5, `${mode} vs ${ground} ${contrast(colour, vars[ground]).toFixed(2)}`);
    }
  }
});

test('theme text colours are readable (>= 4.5:1) in light and dark', () => {
  const pairs = [
    ['text', 'bg'], ['text', 'surface'], ['text', 'sunken'],
    ['text-2', 'surface'], ['text-2', 'sunken'],
    ['text-muted', 'bg'], ['text-muted', 'surface'], ['text-muted', 'sunken'],
    ['on-primary', 'primary'], ['on-primary', 'primary-hover'], ['primary', 'surface'], ['primary', 'bg'],
    ['ok-text', 'ok-bg'], ['danger-text', 'danger-bg'], ['notice-text', 'notice-bg'],
  ];
  for (const [mode, vars] of Object.entries(MODES)) {
    for (const [fg, bg] of pairs) {
      assert.ok(vars[fg] && vars[bg], `${mode} has --${fg} and --${bg}`);
      const r = contrast(vars[fg], vars[bg]);
      assert.ok(r >= 4.5, `${mode} --${fg} on --${bg} ${r.toFixed(2)}`);
    }
  }
});

test('control edges stand out (>= 3:1) on every ground in light and dark', () => {
  for (const [mode, vars] of Object.entries(MODES)) {
    for (const ground of ['bg', 'surface', 'sunken']) {
      const r = contrast(vars['border-control'], vars[ground]);
      assert.ok(r >= 3, `${mode} --border-control on --${ground} ${r.toFixed(2)}`);
    }
  }
});
