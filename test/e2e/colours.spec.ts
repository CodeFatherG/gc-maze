// The Maker says what the occasion is and gets two colours that suit it, one for the box and one for the ribbon and bow, then
// changes either one if they like. Everything the page shows or says about the print colours follows.
import { test, expect, type Locator, type Page } from '@playwright/test';
import { makerPage, OWN_COLOUR } from '../support/maker-page.ts';
import { colourShares } from '../support/picture.ts';

const coloursPage = (page: Page) => ({
  ...makerPage(page),
  announcement: makerPage(page).colours.locator('[aria-live="polite"]'),
  basePicture: (name: RegExp) => makerPage(page).bases.locator('label', { has: page.getByRole('radio', { name }) }).locator('img'),
  bowPicture: (name: RegExp) => makerPage(page).bows.locator('label', { has: page.getByRole('radio', { name }) }).locator('img'),
});

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

/** What the page says about the print colours, without the colours to choose from and without holly, which keeps its own. */
async function said(page: Page): Promise<string> {
  const u = coloursPage(page);
  const texts = await Promise.all([u.fixedParts, u.bowFiles, u.printNotes, u.announcement].map((part) => part.innerText()));
  return texts.join('\n').replace('holly is green leaves and a red berry cap', '');
}

async function expectColours(page: Page, box: string, ribbon: string) {
  const u = coloursPage(page);
  const capital = (words: string) => words[0].toUpperCase() + words.slice(1);
  const note = (part: string) => u.fixedParts.getByRole('listitem').filter({ has: page.getByRole('link', { name: part, exact: true }) });
  for (const part of ['Box top', 'Box base']) await expect(note(part)).toContainText(`${capital(box)}. `);
  await expect(note('Twist pin')).toContainText(`${capital(box)}, or any colour, as the bow hides it.`);
  await expect(note('Ribbon')).toContainText(`${capital(ribbon)}. `);
  await expect(u.bowFiles).toContainText(`Your bow: Rosette. Colour: ${ribbon}.`);
  await expect(u.bowFiles.getByRole('link')).toHaveText([`Rosette bow, ${ribbon}`]);
  await expect(u.printNotes).toContainText(`Colours: ${box} for the box top, box base and drawer; ${ribbon} for the ribbon and the bow`);
}

test('the page opens with Christmas chosen: a green box with a red ribbon and bow', async ({ page }) => {
  const u = coloursPage(page);
  await expect(u.occasion('Christmas')).toBeChecked();
  await expect(u.boxColour('Green')).toBeChecked();
  await expect(u.ribbonColour('Red')).toBeChecked();
  await expect(u.favouriteColours).toHaveCount(0);
  await expect(u.announcement, 'nothing to announce until the Maker picks').toHaveText('');
  await expectColours(page, 'green', 'red');
});

test('an occasion sets both colours, and the page names them everywhere', async ({ page }) => {
  const u = coloursPage(page);
  await u.occasion('Wedding').check();
  await expect(u.boxColour('White')).toBeChecked();
  await expect(u.ribbonColour('Silver')).toBeChecked();
  await expect(u.announcement).toHaveText('Wedding chosen. Box: white. Ribbon and bow: silver.');
  await expectColours(page, 'white', 'silver');
  expect(await said(page)).not.toMatch(/\b(green|red)\b/i);
});

test('a birthday asks for a favourite colour and matches the ribbon and bow to it', async ({ page }) => {
  const u = coloursPage(page);
  await u.occasion('Birthday').check();
  await expect(u.favouriteColour('Blue')).toBeChecked();
  await expectColours(page, 'blue', 'gold');

  await u.favouriteColour(OWN_COLOUR).check();
  await u.ownColour('favourite').fill('#3a7bd5');
  await expectColours(page, 'your own colour (#3A7BD5)', 'gold');

  await u.favouriteColour('Pink').check();
  await expect(u.boxColour('Pink')).toBeChecked();
  await expect(u.ribbonColour('Teal')).toBeChecked();
  await expectColours(page, 'pink', 'teal');

  await u.occasion('Easter').check();
  await expect(u.favouriteColours, 'only a birthday asks').toHaveCount(0);
  await expectColours(page, 'lilac', 'yellow');
  await u.occasion('Birthday').check();
  await expect(u.favouriteColour('Pink'), 'their favourite is still there').toBeChecked();
  await expectColours(page, 'pink', 'teal');
});

test("the Maker changes either colour, also to one of their own, and the occasion stays", async ({ page }) => {
  const u = coloursPage(page);
  await u.occasion('Easter').check();
  await u.boxColour('Blue').check();
  await expect(u.announcement).toHaveText('Box colour: blue.');
  await expectColours(page, 'blue', 'yellow');

  await u.ribbonColour(OWN_COLOUR).check();
  await expect(u.ownColour('ribbon and bow'), 'starts at the colour it had').toHaveValue('#f5ce3e');
  await u.ownColour('ribbon and bow').fill('#d53a7b');
  await expectColours(page, 'blue', 'your own colour (#D53A7B)');
  await expect(u.announcement).toHaveText('Ribbon and bow colour: your own colour (#D53A7B).');
  await expect(u.ribbonColour(OWN_COLOUR)).toBeChecked();
  await expect(u.occasion('Easter')).toBeChecked();

  await u.ribbonColour('White').check();
  await expect(u.ownColour('ribbon and bow')).toHaveCount(0);
  await expectColours(page, 'blue', 'white');
  expect(await said(page)).not.toContain('#D53A7B');
});

test('the base and bow pictures take the colours, and holly and the snowflake keep their own', async ({ page }) => {
  const u = coloursPage(page);
  const seen = async (picture: Locator) => {
    await picture.evaluate((el: HTMLImageElement) => el.decode());
    return colourShares(picture);
  };
  await u.occasion('Birthday').check(); // blue and gold

  const base = await seen(u.basePicture(/^Small window/));
  expect(base.blue, 'a blue floor').toBeGreaterThan(0.3);
  expect(base.yellow, 'the sample drawer stays yellow').toBeGreaterThan(0.02);
  expect(base.green + base.red).toBeLessThan(0.005);

  const rosette = await seen(u.bowPicture(/^Rosette/));
  expect(rosette.yellow, 'a gold bow').toBeGreaterThan(0.05);
  expect(rosette.green + rosette.red + rosette.blue).toBeLessThan(0.005);

  const holly = await seen(u.bowPicture(/^Holly/));
  expect(holly.green, 'green leaves').toBeGreaterThan(0.02);
  expect(holly.red, 'red berries').toBeGreaterThan(0.02);
  expect(holly.blue + holly.yellow).toBeLessThan(0.005);

  const snowflake = await seen(u.bowPicture(/^Snowflake/));
  expect(snowflake.white, 'a white snowflake on a white ground').toBeGreaterThan(0.5);
  expect(snowflake.green + snowflake.red + snowflake.blue + snowflake.yellow).toBeLessThan(0.005);
});

for (const mode of ['light', 'dark'] as const) {
  test(`the page's own colours stay as they are, whatever the box's (${mode})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: mode });
    const u = coloursPage(page);
    const own = async () => ({
      page: await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
      text: await u.h1.evaluate((el) => getComputedStyle(el).color),
      button: await u.generate.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]),
      chosen: await u.bow(/^Rosette/).evaluate((el) => getComputedStyle(el.closest('label')!).borderTopColor), // each radio is in its card
    });
    const before = await own();
    await u.boxColour('Black').check();
    await u.ribbonColour('Yellow').check();
    await expectColours(page, 'black', 'yellow');
    expect(await own()).toEqual(before);
  });
}

test('occasions and colours can be picked from the keyboard', async ({ page }) => {
  const u = coloursPage(page);
  await u.occasion('Christmas').focus();
  await page.keyboard.press('ArrowRight');
  await expect(u.occasion('Birthday')).toBeChecked();
  await expect(u.occasion('Birthday')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(u.favouriteColour('Blue'), 'the favourite colour comes next').toBeFocused();
  await page.keyboard.press('Tab');
  await expect(u.boxColour('Blue')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(u.boxColour('Purple')).toBeChecked();
  await expect(u.boxColour('Purple')).toBeFocused();
  await expectColours(page, 'purple', 'gold');
});
