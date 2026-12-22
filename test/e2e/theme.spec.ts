// The page is built on React and Material UI, and MUI's theme carries the Pine & Ribbon colours.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';

// Pine & Ribbon tokens from the agreed wireframes (Theme artboard).
const MODES: Record<'light' | 'dark', Record<string, string>> = {
  light: { 'background-default': '#FAF8F3', 'background-paper': '#FFFFFF', 'text-primary': '#1E1B16',
    'primary-main': '#1F6A46', 'notice-bg': '#FDF5E1', 'problem-bg': '#FCECEA' },
  dark: { 'background-default': '#14130F', 'background-paper': '#1E1C17', 'text-primary': '#F3EFE6',
    'primary-main': '#4FAE7E', 'notice-bg': '#33290F', 'problem-bg': '#3A1D1A' },
};

for (const [mode, colours] of Object.entries(MODES) as Array<['light' | 'dark', Record<string, string>]>) {
  test(`MUI theme carries Pine & Ribbon (${mode})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: mode });
    await page.goto('/');
    for (const [name, hex] of Object.entries(colours)) {
      await expect
        .poll(() => page.evaluate((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim().toUpperCase(),
          `--mui-palette-${name}`), { message: `--mui-palette-${name}` })
        .toBe(hex);
    }
  });
}

test('the site is built on React and MUI', () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  for (const dep of ['react', 'react-dom', '@mui/material']) {
    expect(pkg.dependencies?.[dep], `${dep} is a dependency`).toBeTruthy();
  }
});
