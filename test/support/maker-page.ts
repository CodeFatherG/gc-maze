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
  stl: 'Download drawer only (.stl)',
  sheet: 'Download solution sheet (.png)',
  print: 'Print solution sheet',
  copyLink: 'Copy link',
} as const;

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
  const boxColours = within.getByRole('group', { name: 'Box colour', exact: true });
  const ribbonColours = within.getByRole('group', { name: 'Ribbon and bow colour', exact: true });
  const favouriteColours = within.getByRole('group', { name: 'Their favourite colour', exact: true });
  const bases = within.getByRole('group', { name: 'Choose a base' });
  const bows = within.getByRole('group', { name: 'Choose a bow' });
  const fixedParts = within.getByRole('region', { name: 'Fixed parts' });
  const printNotes = within.getByRole('region', { name: 'Print notes' });
  return {
    h1: within.getByRole('heading', { level: 1 }),
    steps,
    stepLinks: steps.getByRole('link'),

    // Step 1: choose the maze.
    mazeKinds,
    kind: (name: MazeKind) => mazeKinds.getByRole('button', { name, exact: true }),
    difficulty,
    preset: (name: Preset) => difficulty.getByRole('button', { name, exact: true }),
    seed: textbox('Seed'),
    /** What the page says about the difficulty of the seed typed. */
    seedDifficulty: within.getByTestId('seed-difficulty'),
    generate: button(BUTTON.generate),
    /** On a phone, what Generate will use, repeated beside it. */
    echo: within.locator('.generate-bar > span[aria-hidden="true"]'),

    // Step 2: the maze that was made.
    status: within.getByRole('status'),
    alert: within.getByRole('alert'),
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
    stl: button(BUTTON.stl),
    sheet: button(BUTTON.sheet),
    print: button(BUTTON.print),
    /** The drawer in 3D. Only a phone has the buttons that open and close it. */
    drawerView: within.getByRole('group', { name: '3D view of the drawer', exact: true }),
    drawerPicture: within.getByRole('img', { name: /^3D view of the drawer for seed/ }),
    turnDrawer: (name: DrawerTurn) => button(name),
    resetDrawerView: button('Reset view'),
    openDrawerView: button('View drawer in 3D'),
    closeDrawerView: button('Close 3D view'),
    retryDrawerView: button('Try again'),

    // Step 3: the box and the bow.
    /** The button that opens and closes a section on a phone. */
    sectionToggle: button,
    colours: within.getByRole('region', { name: 'Colours', exact: true }),
    occasions,
    occasion: (name: string) => occasions.getByRole('radio', { name, exact: true }),
    boxColours,
    boxColour: (name: string) => boxColours.getByRole('radio', { name, exact: true }),
    ribbonColours,
    ribbonColour: (name: string) => ribbonColours.getByRole('radio', { name, exact: true }),
    /** Asked for a birthday only. */
    favouriteColours,
    favouriteColour: (name: string) => favouriteColours.getByRole('radio', { name, exact: true }),
    /** Where the Maker picks any colour, once they have chosen OWN_COLOUR. */
    ownColour: (of: 'favourite' | 'box' | 'ribbon and bow') => within.getByLabel(`Your own ${of} colour`, { exact: true }),
    bases,
    base: (name: RegExp) => bases.getByRole('radio', { name }),
    fixedParts,
    part: (name: string) => fixedParts.getByRole('link', { name, exact: true }),
    bows,
    bow: (name: RegExp) => bows.getByRole('radio', { name }),
    bowFiles: within.getByTestId('bow-files'),
    printNotes,
    assemblyOrder: printNotes.getByRole('list', { name: 'Assembly order' }),

    // Step 4: the whole gift box.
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
  };
}
export type MakerPage = ReturnType<typeof makerPage>;

/** Press Generate and wait until the run is over, whether or not it made a maze. */
export async function pressGenerate(page: Page): Promise<void> {
  const { generate } = makerPage(page);
  await generate.click();
  // A busy machine can take minutes over a run, so only the test's own time limit stops this wait.
  await expect(generate).toBeEnabled({ timeout: 0 });
}

/** Enter a seed, press Generate and wait until the run is over, whether or not it made a maze. */
export async function generateSeed(page: Page, seed: number | string): Promise<MakerPage> {
  const u = makerPage(page);
  await u.seed.fill(String(seed));
  await pressGenerate(page);
  return u;
}

/** Make this seed's maze. */
export async function makeMaze(page: Page, seed: number): Promise<MakerPage> {
  const u = await generateSeed(page, seed);
  await expect(u.seedUsed).toHaveText(String(seed));
  return u;
}

/** The choice after the named colours: any colour of the Maker's own. */
export const OWN_COLOUR = 'Your own colour';

/** Have everything there is to choose a colour with on the page at once: a birthday, with three colours of the Maker's own. */
export async function chooseOwnColours(page: Page): Promise<void> {
  const u = makerPage(page);
  await u.occasion('Birthday').check();
  for (const [radio, of, code] of [
    [u.favouriteColour(OWN_COLOUR), 'favourite', '#9a3bd5'],
    [u.boxColour(OWN_COLOUR), 'box', '#3a7bd5'],
    [u.ribbonColour(OWN_COLOUR), 'ribbon and bow', '#d5a43a'],
  ] as const) {
    await radio.check();
    await u.ownColour(of).fill(code);
  }
}

/** Open the 3D view of the drawer just made, on a phone. Anywhere else it shows by itself. */
export async function openDrawerView(page: Page): Promise<void> {
  const u = makerPage(page);
  await u.openDrawerView.click();
  await expect(u.drawerPicture).toBeVisible();
}

/** Go to step 4, where the whole present then shows in 3D by itself. */
export async function showPresent(page: Page): Promise<void> {
  const u = makerPage(page);
  await u.everything.scrollIntoViewIfNeeded();
  await expect(u.presentPicture).toBeVisible();
}

/** Open the 3D view of the whole present, on a phone. */
export async function openPresentView(page: Page): Promise<void> {
  const u = makerPage(page);
  await u.openPresentView.click();
  await expect(u.presentPicture).toBeVisible();
}
