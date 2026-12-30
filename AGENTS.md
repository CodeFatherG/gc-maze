# gc-maze

The guide for every coding agent that works in this repo. `CLAUDE.md` only imports it, so change it here.

Gift Card Slide & Seek is a static site that turns a seed into a hidden maze, a drawer to 3D-print and a solution sheet. The
*Maker* uses the site and prints the box. The *Recipient* solves the box by feel and never sees the site. The
[glossary](docs/domain/glossary.md) has the words to use in code, docs and page text.

## How it works
There is no server: everything runs in the visitor's browser, and nothing leaves it. One press of Generate goes like this:

1. **The page** (`src/presentation/hooks/useMazeRun.ts`) turns the choice into a run or a refusal and posts the run to the maze worker.
2. **The maze worker** calls `runMaze` (`src/application/maker-session/run.ts`), which does the rest in order.
3. **Maze Design** makes the maze. The same seed and kind, sparse or dense, always make the same one.
4. **Drawer Production** cuts the drawer with the geometry kernel (manifold-3d, WebAssembly) and runs the fit tests on it in a
   model of the box. If one fails, nothing can be downloaded.
5. **Solution Guide** makes the sheet, for a released drawer only: one for a gift card and one for cash.
6. **The page** gets back plain data and the files' bytes. It shows the maze, and offers the files until the next run starts.

If the Maker types a name for the gift tag, a worker of its own engraves it with the geometry kernel.

The full download is made later, on the page: the drawer, the sheet, the box parts from `site/fixed_parts/`, the print notes
and the licence go into one zip. If the Maker picked a printer, another worker adds a print project. If anything is missing,
nothing is saved.

The five contexts (Maze Design, Drawer Production, Solution Guide, Print Kit, Maker Session) and who may use whom are in the
[context map](docs/domain/context-map.md). What the site must do is in the [business rules](docs/domain/business-rules.md); code
comments refer to them by number (BR-12).

## Where a change belongs
Code lives in `src/<layer>/<context>/`, and the page in `src/presentation/`. Each context's page in `docs/domain/contexts/` lists its files.

| To change | Start in | Read first |
|---|---|---|
| Mazes, levels, difficulty | `src/domain/maze-design/` | [How a seed becomes a maze](docs/maze-algorithm.md), and *Mazes* below |
| The drawer's shape (grooves, card pocket, ears, finger notches), seed label, stamp or fit tests | `src/domain/drawer-production/` | [Drawer Production](docs/domain/contexts/drawer-production.md) and the [CAD rules](docs/cad-rules.md) |
| The solution sheet, or the steps to open and close | `src/domain/solution-guide/`; painted in `src/infrastructure/solution-guide/` | [Solution Guide](docs/domain/contexts/solution-guide.md) |
| Box parts, bows, gift tags and the names on them, print notes and settings, print colours, printers, plates | `src/domain/print-kit/`; part files in `site/fixed_parts/` | [Print Kit](docs/domain/contexts/print-kit.md); [CAD rules](docs/cad-rules.md) for a part's shape |
| Requests, messages, the link, what the downloads hold | `src/domain/maker-session/`, `src/application/maker-session/` | [Maker Session](docs/domain/contexts/maker-session.md) |
| Workers, zip, 3MF, saving files | `src/infrastructure/maker-session/` | [Maker Session](docs/domain/contexts/maker-session.md) |
| What the page looks like | `src/presentation/` (React and MUI; its colours are in `src/presentation/theme/tokens.ts`) | [Working on the code](docs/development.md) |
| Build, checks | `tools/` | [Working on the code](docs/development.md) |
| Staging, releases | `.github/workflows/` | [Releasing the site](docs/releasing.md) |

A context uses another only where the context map has an arrow, and only through its `index.ts`. The page reaches the rest only
through Maker Session and the Print Kit. `npm run check:layers` enforces this, and
[Working on the code](docs/development.md) has all the rules.

## Code
- All of the site's own code is strict TypeScript (`src/`, `test/`, `tools/`). Don't add `.js`, `.jsx` or `.mjs`
  files; `npm run lint` fails if you do.
- `site/` is the published folder: static files only. `npm run build` writes `site/build/app.js`,
  `site/build/drawer-scene.js`, `site/maze-worker.js`, `site/print-project-worker.js` and `site/gift-tag-worker.js` (all git-ignored).
- three.js is big, so only `src/presentation/drawer-scene.ts` uses it, and the page loads that file only once
  there is a drawer to show.
- Leave `site/vendor/` (third-party) and `test/fixtures/` (recorded data) as they are. Two fixtures change with an approved
  change: `test/fixtures/seed-mazes.json` with the mazes (below), and `test/fixtures/fixed-parts.sha256.json` with a replaced part (CAD rules).
- Node: the version in `.node-version` (22.19 or later; it runs the `.ts` build and tests directly).

## Mazes
A seed must always make the same maze. If you change `src/domain/maze-design/` so that any maze changes, get
the user's approval, and update `docs/maze-algorithm.md`, its fingerprints and `test/fixtures/seed-mazes.json`.
`test/maze.golden.test.ts`, `test/every-seed.test.ts` and `test/e2e/every-seed.spec.ts` fail until the fixture is updated.

## Printed parts
Before you change printed geometry (the drawer or any box part), read the [CAD rules](docs/cad-rules.md) and follow them. An agent
designing a part passes every check in them, the slice and virtual print included, before calling it done.

## Names and sources
- The product is Gift Card Slide & Seek.
- The source material that seeded this repo is no longer kept here. Work from what the repo already holds.
- Refer to that material only by concept ("the reference generator", "the acceptance suite", "the reference spec"),
  never by its file names or the product name it used.

## Commands
| Command | What it runs |
|---|---|
| `npm run serve` | build, then the site at http://127.0.0.1:4173/ |
| `npm run typecheck` | `tsc` in strict mode, three checks: all of `src/` without Node (page), the three workers and what they import without Node or page-only features (worker), and `test/`, `tools/` and the Playwright config with Node |
| `npm run lint` | Oxlint (`.oxlintrc.json`, with our own rules in `tools/lint-rules.ts`): no retries in browser tests, worker messages only through the typed functions, React hook rules. Then `tools/check-file-types.ts`: no JavaScript in the site's own code |
| `npm run check:layers` | the layer check (`tools/check-layers.ts`): every import keeps to its DDD layer and domain context |
| `npm run test:unit` | Node tests (`test/**/*.test.ts`). For one file: `node --test test/unit/link.test.ts` |
| `npm run test:e2e` | build, then Playwright browser tests (`test/e2e/*.spec.ts`) in Chromium, without the 50 mazes in one visit. Add `-- <file>` for one file |
| `npm test` | typecheck, lint, check:layers, test:unit, test:e2e, in that order (what CI runs on pull requests and `main`) |
| `npm run test:everything` | `npm test` with every browser test, in Firefox and WebKit too (what Staging and Release run) |

## Testing
- While working, run only what covers the change: the Node tests, and the browser tests for that area with
  `npm run test:e2e -- <file>`. It builds first; `npx playwright test` alone would test the last build.
- The 50 mazes in one visit, Firefox and WebKit run only with `EVERYTHING=1`, such as
  `EVERYTHING=1 npm run test:e2e -- endurance.spec.ts`. Use it when a change may affect them.
- Everyday runs make every 32nd seed's mazes. After a change to `src/domain/maze-design/`, make them all:
  `EVERYTHING=1 node --test test/every-seed.test.ts` (several minutes). Staging and Release do too.
- Run `npm test` once, before calling an implementation done, and report the results with the other test evidence.
- Tests check the product: what the site does and the files it makes for the Maker. Don't add tests for docs, agent
  rules, repo layout, ignore files or moved folders. Check those by hand (`git grep`, `ls`) and say in the PR that
  they are untested by choice. When such a change alters something the product shows (a name on the solution sheet),
  update the product test that already checks it.
- Before writing test setup, fakes or helpers, look in `test/support/` for one to reuse. When a second test needs the
  same code, move it there and use it in both. Keep the expected results in the test itself.
- A failed browser test keeps a recording (`test-results/<test>/trace.zip`, opened with `npx playwright show-trace`).
  Read it before deciding why the test failed.
- A failed test is never retried automatically, and a failure is never hidden by loosening an assertion or raising a
  timeout, unless the user approves that change.
- No test passes or fails on how long something took: a busy machine would fail it, and the site may be fine. Record the
  time with `recordTimings` (`test/support/timing.ts`) instead. To check that the page never blocks, hold the worker
  (`test/support/held-worker.ts`) and use the page.
- The time limits in `playwright.config.ts` only stop a stuck test. Don't lower them or set shorter ones in a test.
- Each browser test run saves its timings in `timings/` (git-ignored; CI keeps them for 90 days). See `docs/development.md`.

### Intermittent tests
A test that fails once and passes when run again is intermittent. Don't get held up by it:
- Create a ticket that records what failed, the error, the recording if one was kept, how often it failed, and the
  steps to reproduce it.
- If a re-run passes, carry on with the work and mention the ticket in the recap or PR.

### Slow CI runs
When a CI run is much slower than recent runs, cancel it and run it again. You don't need to ask.
- Read the cancelled run's log first (GitHub releases it once the job ends), and say what was slow.
- If the tests themselves were slow, or the new run is slow too, report it: the site may have slowed down.
- This is only for slow runs. Never re-run a failed test to hide the failure.

## Testing note on visual PRs
When a PR changes something people can see (the page, the 3D view, the drawer or the solution sheet), post a testing
note on it as a PR comment, with screenshots from the running site or the files it makes.
- Show what matters in the change: colours, new or changed UI (such as a button or pop-up) and how it behaves. For
  behaviour, show each state, such as before and after a click, or attach a short video.
- Under each image, say what it shows and what was checked. Add a "before" image when an existing look changes.
- Include phone width, and any other size or theme the change affects.
- Attach the files with `gh pr comment <n> --attach`; never commit them. Check each one for private details first.
- If a later push changes how it looks, post a new note with fresh screenshots.
- A PR with nothing to see needs no note.
- Clean up what you made to present testing or to answer a user's request (screenshots, videos, sample files, copies put
  in the repo folder for the user to see) as soon as it is no longer needed: once it shows on the PR, or the user has
  answered. Once the PR is ready to merge, always clean up whatever is left. Delete only what you made, and stop any
  server you started for it.
