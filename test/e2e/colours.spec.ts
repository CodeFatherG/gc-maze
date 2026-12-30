// The Maker says what the occasion is and gets two colours that suit it, one for the box and one for the ribbon and bow, then
// changes either one if they like. Everything the page shows or says about the print colours follows.
import { test, expect, type Locator, type Page } from '@playwright/test';
import { makeMaze, makerPage, openSection } from '../support/maker-page.ts';
import { colourShares } from '../support/picture.ts';

const coloursPage = (page: Page) => ({
  ...makerPage(page),
  /** Also while its section is closed: every section follows the colours at once. */
  parts: (item: 'Box parts' | 'Bow') => page.getByRole('list', { name: item, exact: true, includeHidden: true }).getByRole('listitem', { includeHidden: true }),
  printNotes: page.getByRole('region', { name: 'Print notes', exact: true, includeHidden: true }),
  announcement: makerPage(page).section('Colour').locator('[aria-live="polite"]'),
  basePicture: (name: RegExp) => makerPage(page).bases.locator('label', { has: page.getByRole('radio', { name }) }).locator('img'),
  bowPicture: (name: RegExp) => makerPage(page).bows.locator('label', { has: page.getByRole('radio', { name }) }).locator('img'),
});

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await makeMaze(page, 70);
  await openSection(page, 'Colour');
});

/** What the page says about the print colours, without the colours to choose from and without holly, which keeps its own. */
async function said(page: Page): Promise<string> {
  const u = coloursPage(page);
  const texts = await Promise.all(
    [u.parts('Box parts'), u.parts('Bow'), u.yourBow, u.printNotes.locator('li'), u.announcement].map((part) => part.allTextContents()));
  return texts.flat().join('\n').replace('holly is green leaves and a red berry cap', '');
}

async function expectColours(page: Page, box: string, ribbon: string) {
  const u = coloursPage(page);
  const capital = (words: string) => words[0].toUpperCase() + words.slice(1);
  const note = (part: string, item: 'Box parts' | 'Bow' = 'Box parts') =>
    u.parts(item).filter({ has: page.getByRole('link', { name: part, exact: true, includeHidden: true }) });
  for (const part of ['Box top', 'Box base']) await expect(note(part)).toContainText(`${capital(box)}. `);
  await expect(note('Twist pin')).toContainText(`${capital(box)}, or any colour, as the bow hides it.`);
  for (const part of ['Ribbon', 'Disc']) await expect(note(part)).toContainText(`${capital(ribbon)}. `);
  await expect(u.yourBow).toHaveText(`Your bow: Rosette. Colour: ${ribbon}.`);
  await expect(note('Rosette bow', 'Bow')).toContainText(`${capital(ribbon)}.`);
  await expect(u.printNotes).toContainText(`Colours: ${box} for the box top, box base and drawer; ${ribbon} for the ribbon, disc and bow`);
}

test('the page opens with Christmas chosen: a green box with a red ribbon and bow', async ({ page }) => {
  const u = coloursPage(page);
  await expect(u.occasion('Christmas')).toBeChecked();
  await expect(u.boxColour).toHaveValue('#1f6a46');
  await expect(u.boxColour).toHaveAccessibleDescription('Green #1F6A46');
  await expect(u.ribbonColour).toHaveValue('#b8322a');
  await expect(u.ribbonColour).toHaveAccessibleDescription('Red #B8322A');
  await expect(u.askFavourite).toHaveCount(0);
  await expect(u.announcement, 'nothing to announce until the Maker picks').toHaveText('');
  await expectColours(page, 'green', 'red');
});

test('an occasion sets both colours, and the page names them everywhere', async ({ page }) => {
  const u = coloursPage(page);
  await u.occasion('Wedding').check();
  await expect(u.boxColour).toHaveAccessibleDescription('White #F4F2EC');
  await expect(u.ribbonColour).toHaveAccessibleDescription('Silver #B4B9C0');
  await expect(u.announcement).toHaveText('Wedding chosen. Box: white. Ribbon and bow: silver.');
  await expectColours(page, 'white', 'silver');
  expect(await said(page)).not.toMatch(/\b(green|red)\b/i);
});

test('a birthday asks for a favourite colour and matches the ribbon and bow to it', async ({ page }) => {
  const u = coloursPage(page);
  await u.occasion('Birthday').check();
  await expect(u.favouriteColour).toHaveAccessibleDescription('Blue #2F5FC4');
  await expectColours(page, 'blue', 'gold');

  await u.favouriteColour.fill('#e0457b');
  await expectColours(page, 'your own colour (#E0457B)', 'teal');
  await expect(u.boxColour).toHaveValue('#e0457b');
  await expect(u.ribbonColour).toHaveAccessibleDescription('Teal #1B8A8F');

  await u.occasion('Easter').check();
  await expect(u.askFavourite, 'only a birthday asks').toHaveCount(0);
  await expectColours(page, 'lilac', 'yellow');
  await u.occasion('Birthday').check();
  await expect(u.favouriteColour, 'their favourite is still there').toHaveValue('#e0457b');
  await expectColours(page, 'your own colour (#E0457B)', 'teal');
});

test('the favourite colour is asked for in a popup, which takes no room in the page and comes back when wanted', async ({ page }) => {
  const u = coloursPage(page);
  const height = async () => (await u.section('Colour').boundingBox())!.height;
  await u.occasion('Easter').check();
  const without = await height();

  await u.occasion('Birthday').check();
  await expect(u.askFavourite).toBeVisible();
  expect(await height(), 'nothing moves down for it').toBe(without);
  await u.favouriteDone.click();
  await expect(u.askFavourite).toHaveCount(0);
  await expect(u.occasion('Birthday'), 'back where the Maker was').toBeFocused();

  await u.ribbonColour.fill('#d53a7b');
  await u.occasion('Birthday').click();
  await expect(u.askFavourite).toBeVisible();
  await expectColours(page, 'blue', 'your own colour (#D53A7B)'); // asking again changes nothing
  await page.keyboard.press('Escape');
  await expect(u.askFavourite).toHaveCount(0);

  await u.occasion('Birthday').click();
  await expect(u.askFavourite).toBeVisible();
  await u.h1.click();
  await expect(u.askFavourite, 'closed by a click elsewhere').toHaveCount(0);
});

test('the Maker changes either colour to any other, and the occasion stays', async ({ page }) => {
  const u = coloursPage(page);
  await u.occasion('Easter').check();
  await u.boxColour.fill('#3a7bd5');
  await expect(u.boxColour).toHaveAccessibleDescription('Your own colour #3A7BD5');
  await expect(u.announcement).toHaveText('Box colour: your own colour (#3A7BD5).');
  await expectColours(page, 'your own colour (#3A7BD5)', 'yellow');

  await expect(u.ribbonColour, 'the picker starts at the colour it had').toHaveValue('#f5ce3e');
  await u.ribbonColour.fill('#d53a7b');
  await expectColours(page, 'your own colour (#3A7BD5)', 'your own colour (#D53A7B)');
  await expect(u.announcement).toHaveText('Ribbon and bow colour: your own colour (#D53A7B).');
  await expect(u.occasion('Easter')).toBeChecked();

  await u.occasion('Wedding').check();
  await expectColours(page, 'white', 'silver');
  expect(await said(page)).not.toMatch(/#(3A7BD5|D53A7B)/);
});

test('the base and bow pictures take the colours, and holly and the snowflake keep their own', async ({ page }) => {
  const u = coloursPage(page);
  const seen = async (picture: Locator) => {
    await picture.evaluate((el: HTMLImageElement) => el.decode());
    return colourShares(picture);
  };
  await u.occasion('Birthday').check(); // blue and gold

  await openSection(page, 'Base');
  const base = await seen(u.basePicture(/^Small window/));
  expect(base.blue, 'a blue floor').toBeGreaterThan(0.3);
  expect(base.yellow, 'the sample drawer stays yellow').toBeGreaterThan(0.02);
  expect(base.green + base.red).toBeLessThan(0.005);

  await openSection(page, 'Bow');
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
    const chosenBorder = async () => {
      await openSection(page, 'Bow');
      const border = await u.bow(/^Rosette/).evaluate((el) => getComputedStyle(el.closest('label')!).borderTopColor); // each radio is in its card
      await openSection(page, 'Colour');
      return border;
    };
    const own = async () => ({
      chosen: await chosenBorder(),
      page: await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
      text: await u.h1.evaluate((el) => getComputedStyle(el).color),
      button: await u.generate.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]),
    });
    const before = await own();
    await u.boxColour.fill('#2a2a2d');
    await u.ribbonColour.fill('#f5ce3e');
    await expectColours(page, 'your own colour (#2A2A2D)', 'your own colour (#F5CE3E)');
    expect(await own()).toEqual(before);
  });
}

test('the keyboard reaches every occasion and colour, and can pass the birthday by', async ({ page }) => {
  const u = coloursPage(page);
  await u.occasion('Christmas').focus();
  await page.keyboard.press('ArrowRight');
  await expect(u.occasion('Birthday')).toBeChecked();
  await expect(u.askFavourite).toBeVisible();
  await expect(u.occasion('Birthday'), 'the popup leaves the focus alone').toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(u.occasion('Wedding')).toBeChecked();
  await expect(u.askFavourite).toHaveCount(0);

  await page.keyboard.press('ArrowLeft');
  await expect(u.askFavourite).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(u.favouriteColour, 'the favourite colour comes next').toBeFocused();
  await page.keyboard.press('Tab');
  await expect(u.favouriteDone).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(u.boxColour).toBeFocused();
  await expect(u.askFavourite, 'closed once the Maker moves on').toHaveCount(0);
  await page.keyboard.press('Tab');
  await expect(u.ribbonColour).toBeFocused();
});
