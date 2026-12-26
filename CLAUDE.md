# gc-maze

Gift Card Slide & Seek: a static site that turns a seed into a hidden maze, a drawer to 3D-print and a
solution sheet. See `docs/development.md` for the layout and `docs/domain/` for the domain model.

## Code
- All of the site's own code is strict TypeScript (`src/`, `test/`, `tools/`). Don't add `.js`, `.jsx` or `.mjs`
  files; `npm run lint` fails if you do.
- `site/` is the published folder: static files only. `npm run build` writes `site/build/app.js`,
  `site/build/drawer-scene.js` and `site/maze-worker.js` (all git-ignored).
- three.js is big, so only `src/presentation/drawer-scene.ts` uses it, and the page loads that file only once
  there is a drawer to show.
- Leave `site/vendor/` (third-party) and `test/fixtures/` (recorded data) as they are.
- A seed must always make the same maze. If you change `src/domain/maze-design/` so that any maze changes, get
  the user's approval, and update `docs/maze-algorithm.md`, its fingerprints and `test/fixtures/seed-mazes.json`.
  `test/maze.golden.test.ts`, `test/every-seed.test.ts` and `test/e2e/every-seed.spec.ts` fail until the fixture is updated.
- Node: the version in `.node-version` (22.19 or later; it runs the `.ts` build and tests directly).

## References
- `reference/` holds source material that seeded this repo: the reference generator, the acceptance suite, the spec and
  the original parts. It is git-ignored, it is not a deliverable, and it will be deleted once it is no longer needed.
  It may be missing (a fresh clone, a worktree, CI): work from what the repo already holds.
- Treat it as read-only. Don't edit it, fix it, test it or file tickets against it.
- No committed file names it: not its folder, paths or file names, nor the product name it uses. Refer to it only by
  concept ("the reference generator", "the acceptance suite", "the reference spec").
- When the project needs something from it, copy that piece into the project layout (data under `test/fixtures/`) and
  say in plain words what it came from.
- The product is Gift Card Slide & Seek.

## Checks
| Command | What it runs |
|---|---|
| `npm run typecheck` | `tsc` in strict mode, three checks: all of `src/` without Node (page), the maze worker and what it imports without Node or page-only features (worker), and `test/`, `tools/` and the Playwright config with Node |
| `npm run lint` | Oxlint (`.oxlintrc.json`, with our own rules in `tools/lint-rules.ts`): no retries in browser tests, worker messages only through the typed functions, React hook rules. Then `tools/check-file-types.ts`: no JavaScript in the site's own code |
| `npm run check:layers` | the layer check (`tools/check-layers.ts`): every import keeps to its DDD layer and domain context (see `docs/development.md`) |
| `npm run test:unit` | Node tests (`test/**/*.test.ts`) |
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
