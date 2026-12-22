// The page keeps the old page's colours, arrangement and words; sizes, spacing, fonts and control shapes may
// differ. Each scene is reached on the old page (a copy in test/fixtures/look-baseline/) and on the site, in
// the same browser, viewport and colour mode, then compared item by item (test/support/look.ts). Parts the
// old page never had are left out of the word comparison by marker; their own tests check them. Step 1 was
// redesigned, so it is compared only as a card.
import { test, expect, type BrowserContext, type Page, type ViewportSize } from '@playwright/test';
import { startBaselineServer, collect, compareLook, compareText } from '../support/look.ts';
import { fixRandomStart } from '../support/random-start.ts';

const DESKTOP = { width: 1280, height: 720 };
const PHONE = { width: 390, height: 844 };
const SEARCH_LABEL = 'Find the next seed if this one is too easy';

/** One scene: a screen size and colour mode, and how to reach the state compared. */
interface Scene {
  viewport: ViewportSize;
  mode: 'light' | 'dark';
  reach: (page: Page) => Promise<void>;
}

/**
 * Reach an accepted seed 70 with a first pull. The old page takes the seed with search off; the site gets it from a
 * Normal pick starting at 70, which requires a first pull, so both pages show the same fit summary.
 */
async function accept70(page: Page): Promise<void> {
  const search = page.getByLabel(SEARCH_LABEL);
  if (await search.count()) {
    await page.getByLabel('Seed', { exact: true }).fill('70');
    await search.setChecked(false);
  } else {
    await fixRandomStart(page, 70);
    await page.getByRole('group', { name: 'Difficulty' }).getByRole('button', { name: 'Normal', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Generate maze' }).click();
  await expect(page.getByRole('button', { name: 'Generate maze' })).toBeEnabled();
}

/** Type a seed and press Generate (on the site this uses the seed as is; "abc" is refused on both pages). */
async function typeSeed(page: Page, text: string): Promise<void> {
  await page.getByLabel('Seed', { exact: true }).fill(text);
  await page.getByRole('button', { name: 'Generate maze' }).click();
  await expect(page.getByRole('button', { name: 'Generate maze' })).toBeEnabled();
}

async function openAllSections(page: Page): Promise<void> {
  for (const name of ['Fixed parts', 'Bow', 'Print notes']) {
    const t = page.getByRole('button', { name, exact: true });
    if ((await t.getAttribute('aria-expanded')) !== 'true') await t.click();
    await expect(t).toHaveAttribute('aria-expanded', 'true');
  }
}

const SCENES: Record<string, Scene> = {
  'desktop light start': { viewport: DESKTOP, mode: 'light', reach: async () => {} },
  'desktop dark start': { viewport: DESKTOP, mode: 'dark', reach: async () => {} },
  'phone light start': { viewport: PHONE, mode: 'light', reach: async () => {} },
  'phone dark start': { viewport: PHONE, mode: 'dark', reach: async () => {} },
  'desktop light accepted': {
    viewport: DESKTOP, mode: 'light',
    reach: async (page) => {
      await accept70(page);
      await expect(page.getByTestId('seed-used')).toHaveText('70');
    },
  },
  'desktop light invalid seed': {
    viewport: DESKTOP, mode: 'light',
    reach: async (page) => {
      await typeSeed(page, 'abc');
      await expect(page.getByRole('alert')).toBeVisible();
    },
  },
  'phone light with every section open': { viewport: PHONE, mode: 'light', reach: openAllSections },
  'phone light accepted': {
    viewport: PHONE, mode: 'light',
    reach: async (page) => {
      await accept70(page);
      await expect(page.getByTestId('seed-used')).toHaveText('70');
    },
  },
};

let baseline: Awaited<ReturnType<typeof startBaselineServer>> | undefined;
test.beforeAll(async () => { baseline = await startBaselineServer(); });
test.afterAll(async () => { await baseline?.close(); });

/** Reach the scene on the old page and on the site; return both measurements. */
async function both(context: BrowserContext, scene: Scene) {
  const out = [];
  for (const url of [baseline!.url, '/']) { // started in beforeAll
    const page = await context.newPage();
    await page.setViewportSize(scene.viewport);
    await page.emulateMedia({ colorScheme: scene.mode });
    await page.goto(url);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hide a gift card behind a maze');
    await expect(page.getByRole('group', { name: 'Choose a bow' }).getByRole('radio')).toHaveCount(
      scene.viewport === PHONE ? 0 : 10,
    );
    await scene.reach(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    out.push(await collect(page));
    await page.close();
  }
  return out;
}

for (const [name, scene] of Object.entries(SCENES)) {
  test(`looks the same as the old page: ${name}`, async ({ context }) => {
    const [base, next] = await both(context, scene);
    expect(Object.values(base.items).filter(Boolean).length, 'items found on the old page').toBeGreaterThan(20);
    expect(compareLook(base, next)).toEqual([]);
  });

  test(`same words as the old page: ${name}`, async ({ context }) => {
    const [base, next] = await both(context, scene);
    expect(base.texts.main.length, 'text found on the old page').toBeGreaterThan(100);
    expect(compareText(base, next)).toEqual([]);
  });
}
