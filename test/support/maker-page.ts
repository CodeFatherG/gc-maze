// How the browser tests find what is on the page, and make a maze with it. Each control is found here and nowhere else,
// so changing one on the page means changing one line here. What a control should say or do stays in the test.
import { expect, type Locator, type Page } from '@playwright/test';

export type MazeKind = 'Sparse' | 'Dense';
export type Preset = 'Easy' | 'Normal' | 'Hard' | 'Expert';
export const LABEL_STYLES = ['Binary dots', 'Hex', 'Decimal'] as const;
export type LabelStyle = (typeof LABEL_STYLES)[number];
export const DRAWER_TURNS = ['Turn left', 'Turn right', 'Tilt up', 'Tilt down', 'Zoom in', 'Zoom out'] as const;
/** The buttons that move the whole present in 3D, named apart from the drawer's. */
export const PRESENT_TURNS = [
  'Turn present left', 'Turn present right', 'Tilt present up', 'Tilt present down', 'Zoom in on present', 'Zoom out from present',
] as const;
export type PresentTurn = (typeof PRESENT_TURNS)[number];
export type DrawerTurn = (typeof DRAWER_TURNS)[number];

/** The full names of the buttons that some tests must also find from inside the page, in the same moment as a press. */
export const BUTTON = {
  generate: 'Generate maze',
  everything: 'Download everything (.zip)',
  copyLink: 'Copy link',
} as const;

/** The page's steps, each with its sections, in order. One step is open at a time, and one section of it. */
export const STEPS = {
  '1 Maze': ['Your maze', 'Check your maze'],
  '2 Customise': ['Colour', 'Base', 'Gift tag', 'Bow'],
  '3 Download': ['Your gift box', 'Print notes'],
} as const;
export type StepName = keyof typeof STEPS;
export type SectionName = (typeof STEPS)[StepName][number];
export const STEP_NAMES = Object.keys(STEPS) as StepName[];

/** Everything on the page that more than one test uses. Give a part of the page to look only inside that part. */
export function makerPage(within: Page | Locator) {
  const button = (name: string) => within.getByRole('button', { name, exact: true });
  const textbox = (name: string) => within.getByRole('textbox', { name, exact: true });
  const mazeKinds = within.getByRole('group', { name: 'Maze', exact: true });
  const difficulty = within.getByRole('group', { name: 'Difficulty' });
  const labelStyles = within.getByRole('group', { name: 'Seed label' });
  const map = within.getByRole('img', { name: /^Maze map for seed/ });
  const steps = within.getByRole('navigation', { name: 'Steps' });
  const occasions = within.getByRole('group', { name: "What's the occasion?" });
  const askFavourite = within.getByRole('dialog', { name: 'Their favourite colour' });
  const bases = within.getByRole('group', { name: 'Choose a base' });
  const bows = within.getByRole('group', { name: 'Choose a bow' });
  const tags = within.getByRole('group', { name: 'Choose a gift tag' });
  const files = within.getByRole('list', { name: 'In this download', exact: true });
  const extras = within.getByRole('group', { name: 'Extras', exact: true });
  const printNotes = within.getByRole('region', { name: 'Print notes' });
  return {
    h1: within.getByRole('heading', { level: 1 }),
    steps,
    stepLinks: steps.getByRole('link'),
    step: (name: StepName) => within.getByRole('region', { name, exact: true }),
    section: (name: SectionName) => within.getByRole('region', { name, exact: true }),
    /** The buttons that open and close a step or a section. Those of a locked step are off, but still there to reach. */
    stepToggle: (name: StepName) => button(name),
    sectionToggle: (name: SectionName) => button(name),

    // Your maze.
    mazeKinds,
    kind: (name: MazeKind) => mazeKinds.getByRole('button', { name, exact: true }),
    difficulty,
    preset: (name: Preset) => difficulty.getByRole('button', { name, exact: true }),
    seed: textbox('Seed'),
    /** What the page says about the difficulty of the seed typed. */
    seedDifficulty: within.getByTestId('seed-difficulty'),
    /** Found in a closed section too, as it is off for as long as a run goes on. */
    generate: within.getByRole('button', { name: BUTTON.generate, exact: true, includeHidden: true }),
    /** On a phone, what Generate will use, repeated beside it. */
    echo: within.locator('.generate-bar > span[aria-hidden="true"]'),

    // Between the two sections of the Maze step: how the run is going.
    status: within.getByRole('status'),
    alert: within.getByRole('alert'),

    // Check your maze.
    result: within.getByTestId('result'),
    /** Says whether the maze made is sparse or dense. */
    kindMade: within.getByTestId('maze-kind'),
    seedUsed: within.getByTestId('seed-used'),
    seedNote: within.getByTestId('seed-note'),
    stat: (name: string) => within.getByTestId(`stat-${name}`),
    summary: within.getByTestId('fit-summary'),
    labelStyles,
    style: (name: LabelStyle) => labelStyles.getByRole('button', { name, exact: true }),
    /** The seed label as engraved on the drawer. */
    label: within.getByTestId('seed-label'),
    map,
    route: map.locator('[data-part="route"]'),
    showSolution: button('Show solution'),
    hideSolution: button('Hide solution'),
    copyLink: button(BUTTON.copyLink),
    /** The drawer in 3D. Only a phone has the buttons that open and close it. */
    drawerView: within.getByRole('group', { name: '3D view of the drawer', exact: true }),
    drawerPicture: within.getByRole('img', { name: /^3D view of the drawer for seed/ }),
    turnDrawer: (name: DrawerTurn) => button(name),
    resetDrawerView: button('Reset view'),
    openDrawerView: button('View drawer in 3D'),
    closeDrawerView: button('Close 3D view'),
    retryDrawerView: button('Try again'),

    // Customise.
    occasions,
    occasion: (name: string) => occasions.getByRole('radio', { name, exact: true }),
    /** Each opens the device's colour picker, and is described by the name and code of its colour. */
    boxColour: within.getByLabel('Box colour', { exact: true }),
    ribbonColour: within.getByLabel('Ribbon and bow colour', { exact: true }),
    /** The popup that a birthday opens. */
    askFavourite,
    favouriteColour: askFavourite.getByLabel('Their favourite colour', { exact: true }).and(within.locator('input')),
    favouriteDone: askFavourite.getByRole('button', { name: 'Done', exact: true }),
    bases,
    base: (name: RegExp) => bases.getByRole('radio', { name }),
    bows,
    bow: (name: RegExp) => bows.getByRole('radio', { name }),
    /** Says which bow is picked, and its colour. */
    yourBow: within.getByTestId('your-bow'),
    tags,
    tag: (name: RegExp) => tags.getByRole('radio', { name }),
    /** Shows once a tag is picked. */
    tagName: textbox('Name on the tag (optional)'),
    /** The face of the tag, once this name is engraved on it. */
    engraved: (name: string) => within.getByRole('img', { name: `Your tag with “${name}” on it`, exact: true }),

    // Your gift box.
    /** Everything in the full download, one item for each kind of file. */
    files,
    contents: files.locator('> li'),
    /** The parts listed under an item, such as 'Box parts'. */
    parts: (item: 'Box parts' | 'Bow' | 'Extras') => files.getByRole('list', { name: item, exact: true }),
    part: (name: string) => files.getByRole('link', { name, exact: true }),
    /** The tag with a name is made for the Maker, so a button saves it. A blank one is a part like any other. */
    engravedTagFile: files.getByRole('button', { name: /^Download (gift|hanging) tag$/ }),
    stl: button('Download card drawer'),
    sheet: button('Download solution sheet'),
    print: button('Print solution sheet'),
    project: button('Download print project (3MF)'),
    notesFile: button('Download print notes'),
    licenceFile: button('Download licence'),
    /** Optional parts, each picked on its own. */
    extras,
    extra: (name: string) => extras.getByRole('checkbox', { name, exact: true }),
    /** Optional. Pick one with pickPrinter(). */
    printer: within.getByRole('combobox', { name: 'Your printer (optional)', exact: true }),
    clearPrinter: button('Clear printer'),
    everything: button(BUTTON.everything),
    /** The whole present in 3D. Only a phone has the buttons that open and close it. */
    presentView: within.getByRole('group', { name: '3D view of your present', exact: true }),
    presentPicture: within.getByRole('img', { name: /^3D view of your present for seed/ }),
    turnPresent: (name: PresentTurn) => button(name),
    resetPresentView: button('Reset present view'),
    /** Takes the present apart: 0 is put together, 100 all apart. */
    presentSlider: within.getByRole('slider', { name: 'Take present apart', exact: true }),
    openPresentView: button('View present in 3D'),
    closePresentView: button('Close present view'),
    retryPresentView: button('Load present again'),

    // Print notes.
    printNotes,
    assemblyOrder: printNotes.getByRole('list', { name: 'Assembly order' }),
  };
}
export type MakerPage = ReturnType<typeof makerPage>;

/**
 * Wait until the run just started is over, whether or not it made a maze. Pressing Generate starts a run, and so does
 * changing the label style of the maze shown. Generate is off from that moment until the run ends.
 */
export async function waitForRun(page: Page): Promise<void> {
  // A busy machine can take minutes over a run, so only the test's own time limit stops this wait.
  await expect(makerPage(page).generate).toBeEnabled({ timeout: 0 });
}

/** Open this section, and the step it is in, unless it is open already. */
export async function openSection(page: Page, name: SectionName): Promise<void> {
  const u = makerPage(page);
  const step = STEP_NAMES.find((of) => (STEPS[of] as readonly string[]).includes(name))!; // every section is in a step
  for (const toggle of [u.stepToggle(step), u.sectionToggle(name)]) {
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  }
}

/** Nothing can be picked or downloaded, and both steps say this about why. */
export async function expectNoDownloads(u: MakerPage, why: string): Promise<void> {
  for (const name of ['2 Customise', '3 Download'] as const) {
    await expect(u.stepToggle(name)).toBeDisabled();
    await expect(u.stepToggle(name)).toHaveAccessibleDescription(why);
  }
  for (const button of [u.everything, u.stl, u.sheet, u.print]) await expect(button).toBeHidden();
}

/** Pick something in a section of Customise, and go back to the gift box. */
export async function customise(page: Page, section: (typeof STEPS)['2 Customise'][number], choice: Locator): Promise<void> {
  await openSection(page, section);
  await choice.check();
  await openSection(page, 'Your gift box');
}

/** Pick this gift tag and type a name for it, or change the name there is. */
export async function nameTag(page: Page, tag: RegExp, name: string): Promise<void> {
  const u = makerPage(page);
  await openSection(page, 'Gift tag');
  await u.tag(tag).check();
  await u.tagName.fill(name);
}

/** Press Generate and wait until the run is over, whether or not it made a maze. Then go to Check your maze. */
export async function pressGenerate(page: Page): Promise<void> {
  await openSection(page, 'Your maze');
  await makerPage(page).generate.click();
  await waitForRun(page);
  await openSection(page, 'Check your maze');
}

/** Enter a seed and press Generate, as pressGenerate does. */
export async function generateSeed(page: Page, seed: number | string): Promise<MakerPage> {
  const u = makerPage(page);
  await openSection(page, 'Your maze');
  await u.seed.fill(String(seed));
  await pressGenerate(page);
  return u;
}

/** Make this seed's maze, and go to Check your maze. */
export async function makeMaze(page: Page, seed: number): Promise<MakerPage> {
  const u = await generateSeed(page, seed);
  await expect(u.seedUsed).toHaveText(String(seed));
  return u;
}

/** The printers offered under the box, once the Maker types in it or opens it. */
export const printersOffered = (page: Page) => page.getByRole('listbox', { name: 'Your printer (optional)' }).getByRole('option');

/** Pick this printer in Your gift box. */
export async function pickPrinter(page: Page, name: string): Promise<void> {
  const { printer } = makerPage(page);
  await openSection(page, 'Your gift box');
  await printer.fill(name);
  await page.getByRole('option', { name, exact: true }).click();
  await expect(printer).toHaveValue(name);
}

/** Have everything there is to choose a colour with on the page at once: a birthday, with three colours of the Maker's own. */
export async function chooseOwnColours(page: Page): Promise<void> {
  const u = makerPage(page);
  await openSection(page, 'Colour');
  await u.occasion('Birthday').check();
  await u.favouriteColour.fill('#9a3bd5');
  await u.boxColour.fill('#3a7bd5');
  await u.ribbonColour.fill('#d5a43a');
  await u.occasion('Birthday').click(); // the popup closed when the Maker went on to the box
  await expect(u.askFavourite).toBeVisible();
}

/** Open the 3D view of the drawer just made, on a phone. Anywhere else it shows by itself. */
export async function openDrawerView(page: Page): Promise<void> {
  const u = makerPage(page);
  await openSection(page, 'Check your maze');
  await u.openDrawerView.click();
  await expect(u.drawerPicture).toBeVisible();
}

/** Go to Your gift box, where the whole present then shows in 3D by itself. */
export async function showPresent(page: Page): Promise<void> {
  const u = makerPage(page);
  await openSection(page, 'Your gift box');
  await u.printer.scrollIntoViewIfNeeded(); // level with the 3D view
  await expect(u.presentPicture).toBeVisible();
}

/** Open the 3D view of the whole present, on a phone. */
export async function openPresentView(page: Page): Promise<void> {
  const u = makerPage(page);
  await openSection(page, 'Your gift box');
  await u.openPresentView.click();
  await expect(u.presentPicture).toBeVisible();
}
