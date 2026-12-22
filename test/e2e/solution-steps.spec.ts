// A screen reader can't see the red route, so while the Maker has the solution shown, the steps are also
// there as text (the same lines as the sheet). Hidden again with the route, so nothing is read out by accident.
import { test, expect } from '@playwright/test';
import { labelText } from '../../src/domain/drawer-production/label.ts';
import { layOutMaze } from '../../src/domain/maze-design/maze.ts';
import { sheetLayout } from '../../src/domain/solution-guide/sheet.ts';

/** The lines the sheet for seed 70 lists in the column at x. */
const column = (x: number) =>
  sheetLayout(layOutMaze(70), { text: labelText(70), dots: true }).ops.flatMap((o) =>
    o.op === 'text' && o.x === x && o.y >= 300 ? [o.text.replace(/^\s*\d+\. /, '')] : []);

test('showing the solution gives screen readers the steps, hiding it takes them away', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Seed', { exact: true }).fill('70');
  await page.getByRole('button', { name: 'Generate maze' }).click();
  await expect(page.getByRole('button', { name: 'Generate maze' })).toBeEnabled();

  const open = page.getByRole('list', { name: 'To open', exact: true });
  const close = page.getByRole('list', { name: 'To close (for you)', exact: true });
  await expect(open).toHaveCount(0);
  await expect(close).toHaveCount(0);

  await page.getByRole('button', { name: 'Show solution' }).click();
  await expect(open.getByRole('listitem')).toHaveText(column(640));
  await expect(close.getByRole('listitem')).toHaveText(column(1200));
  for (const list of [open, close]) {
    const box = await list.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { w: r.width, h: r.height };
    });
    expect(box.w <= 1 && box.h <= 1, 'visually hidden').toBe(true);
  }

  await page.getByRole('button', { name: 'Hide solution' }).click();
  await expect(open).toHaveCount(0);
  await expect(close).toHaveCount(0);
});
