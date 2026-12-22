# gc-maze

Gift Card Slide & Seek: a static site that turns a seed into a hidden maze, a drawer to 3D-print and a
solution sheet. See `README.md` for the layout and `docs/domain/` for the domain model.

## Code
- All of the site's own code is strict TypeScript (`src/`, `test/`, `tools/`). Don't add `.js`, `.jsx` or `.mjs`
  files; `test/typescript.test.ts` fails if you do.
- `site/` is the published folder: static files only. `npm run build` writes `site/build/app.js` and
  `site/maze-worker.js` (both git-ignored).
- Leave `site/vendor/` (third-party) and `test/fixtures/` (recorded data) as they are.
- A seed must always make the same maze. If you change `src/maze/` or a preset so that any maze changes, get the user's
  approval, and update `docs/maze-algorithm.md`, its fingerprint and `test/fixtures/seed-mazes.json`; `test/every-seed.test.ts`
  fails until you do.
- Node: the version in `.node-version` (22.18 or later; it runs the `.ts` build and tests directly).

## Checks
| Command | What it runs |
|---|---|
| `npm run typecheck` | `tsc` in strict mode, three checks: all of `src/` without Node (page), the maze worker and what it imports without Node or page-only features (worker), and `test/`, `tools/` and the Playwright config with Node |
| `npm run test:unit` | Node tests (`test/**/*.test.ts`) |
| `npm run test:e2e` | build, then Playwright browser tests (`test/e2e/*.spec.ts`) |
| `npm test` | all three, in that order (what CI runs) |

## Repeat the tests before calling an implementation done
One green run doesn't prove the tests are sound: a test that fails only sometimes, on code that is fine,
blocks merges and teaches people to ignore red CI. So, at the end of every implementation (before the
recap, the commit that finishes the work, or opening or updating a PR), run the whole suite with repeats:

```
npm run typecheck
for i in 1 2 3 4 5; do npm run test:unit || break; done
npm run build && npx playwright test --repeat-each=5
```

- Every repeat must pass. Report the repeat counts and results with the other test evidence.
- If any repeat fails, the work is not done. Find out why: a bug in the code, or a test that depends on
  timing, order or shared state. Fix the cause. Never make it pass by re-running until it is green, by
  loosening an assertion, or by adding retries, unless the user approves that change.
- A timing check (a speed or "never blocks" budget) must still fail on a real slowdown, but must not fail on
  one slow sample from a busy machine. Take five measurements and judge them with `assertMedianUnder`
  (`test/support/timing.ts`), and base the limit on a stated target.
