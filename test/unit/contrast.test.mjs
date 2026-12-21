// WCAG 2.2 SC 1.4.11 (non-text contrast): form-control borders and focus indicators need 3:1
// against what they sit on. Reads the real stylesheet so a colour change can't regress silently.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../../site/style.css', import.meta.url), 'utf8');
const vars = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
const resolve = (v) => (v.startsWith('var(') ? vars[v.slice(6, -1)] : v);

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function colourIn(selector, property) {
  const block = css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  assert.ok(block, `rule for ${selector}`);
  const value = block[1].match(new RegExp(`${property}:[^;]*?(var\\(--[\\w-]+\\)|#[0-9a-fA-F]{6})`));
  assert.ok(value, `${property} colour in ${selector}`);
  return resolve(value[1]);
}

const PAGE = vars.paper;
const WHITE = '#ffffff';

test('text input border is distinguishable (>= 3:1 against page and field)', () => {
  const border = colourIn('input[type="text"]', 'border');
  assert.ok(contrast(border, PAGE) >= 3, `vs page ${contrast(border, PAGE).toFixed(2)}`);
  assert.ok(contrast(border, WHITE) >= 3, `vs field ${contrast(border, WHITE).toFixed(2)}`);
});

test('keyboard focus outline is distinguishable (>= 3:1 against the page)', () => {
  const outline = colourIn('button:focus-visible, input:focus-visible', 'outline');
  assert.ok(contrast(outline, PAGE) >= 3, `vs page ${contrast(outline, PAGE).toFixed(2)}`);
  assert.ok(contrast(outline, WHITE) >= 3, `vs white ${contrast(outline, WHITE).toFixed(2)}`);
});

test('chosen bow card border is distinguishable (>= 3:1 against page and card)', () => {
  const border = colourIn('.bow:has(:checked)', 'border-color');
  assert.ok(contrast(border, PAGE) >= 3, `vs page ${contrast(border, PAGE).toFixed(2)}`);
  assert.ok(contrast(border, WHITE) >= 3, `vs card ${contrast(border, WHITE).toFixed(2)}`);
});

test('bow card focus outline is distinguishable (>= 3:1 against the page)', () => {
  const outline = colourIn('.bow:has(:focus-visible)', 'outline');
  assert.ok(contrast(outline, PAGE) >= 3, `vs page ${contrast(outline, PAGE).toFixed(2)}`);
});

test('bow print warnings are readable text (>= 4.5:1 on the page)', () => {
  const colour = colourIn('.bow-notes', 'color');
  assert.ok(contrast(colour, PAGE) >= 4.5, `vs page ${contrast(colour, PAGE).toFixed(2)}`);
});
