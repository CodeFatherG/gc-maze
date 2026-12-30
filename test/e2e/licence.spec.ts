// Anyone who downloads a file can see how they may use it and who to credit. Files can be downloaded one at a time,
// without the licence file, so the page itself always says so.
import { test, expect } from '@playwright/test';
import { CREDIT, LICENCE_URL } from '../support/licence.ts';
import { generateSeed, makerPage, openSection } from '../support/maker-page.ts';
import { DESKTOP, PHONE } from '../support/screens.ts';

for (const [where, viewport] of Object.entries({ desktop: DESKTOP, phone: PHONE })) {
  test(`the page says who to credit and links to the licence, before and after a maze is made (${where})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const footer = page.getByRole('contentinfo');
    const link = footer.getByRole('link', { name: 'Licence: CC BY-NC-SA 4.0 (opens in a new tab)', exact: true });
    const expectLicence = async () => {
      await expect(footer).toContainText(CREDIT);
      await expect(footer).toContainText(
        'Every file you download here, on its own or together, is free to share and remix with credit, under the same licence, not for sale.',
      );
      await expect(link).toHaveAttribute('href', LICENCE_URL);
      // A new tab keeps the maze and the choices made; no referrer keeps the visit private.
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /\bnoreferrer\b/);
    };
    await expectLicence();
    await generateSeed(page, 70);
    await expect(makerPage(page).seedUsed).toHaveText('70');
    await expectLicence();

    await openSection(page, 'Your maze');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(link).toBeInViewport({ ratio: 1 });
    if (where === 'phone') {
      const box = (await link.boundingBox())!; // in view (checked above)
      const bar = (await makerPage(page).generate.boundingBox())!; // the phone bar shows while Your maze is open
      expect(box.y + box.height, 'the link is above the Generate bar').toBeLessThanOrEqual(bar.y);
    }
  });
}
