# gc-maze

**Gift Card Slide & Seek** is a free, static website for a 3D-printed gift box whose drawer opens only
when the recipient solves a hidden maze by feel. The Maker picks a level or enters a seed, and gets a
sparse or dense maze that starts with the pull that reveals its seed number, and a drawer to print that has passed every
fit test in the box. Every seed makes a maze: [how a seed becomes a maze](docs/maze-algorithm.md).

Everything runs in the visitor's browser. The site makes no requests to any other site.

## Layout

| Path | What it is |
| --- | --- |
| `site/` | The published site: plain static files. `npm run build` adds `site/build/app.js`, `site/build/drawer-scene.js` (the 3D views, loaded only once there is a drawer to show) and `site/maze-worker.js` (all git-ignored) |
| `site/index.html` | Page shell: loads the bundle; says the site needs JavaScript when it is off |
| `src/` | All of the site's own code, in TypeScript, bundled by `tools/build.ts` (esbuild). Laid out by layer, then by domain context. `package.json` marks it free of side effects, so the page bundle drops whatever it doesn't use: no module may do work when it is imported, except the two entries (`presentation/main.tsx` and the maze worker) |
| `src/domain/<context>/` | Each domain context's rules, with its public face in `index.ts`: `maze-design` (the algorithm that turns every seed into a sparse and a dense maze, `docs/maze-algorithm.md`; the levels, each seed's difficulty, the pick by level), `drawer-production` (the drawer and box shell, the drawer file and its name, the fit tests), `solution-guide` (the step lists, the map, the solution sheet and its name), `print-kit` (the box parts, the base and bow catalogues, the print notes, the licence of the downloaded files), `maker-session` (reading the seed, plain-language messages, the shared link, what a run shows, what the full download holds) |
| `src/application/<context>/` | Each context's use cases: Drawer Production releases drawers with the kernel kept warm, Solution Guide makes the sheet, Maker Session owns the run (maze, drawer, sheet) and puts the full download together |
| `src/infrastructure/<context>/` | What talks to the outside: the geometry kernel loader, the sheet painter (canvas), and for Maker Session the maze worker (`worker/`, served as `site/maze-worker.js`) with its typed messages, the zip, saving and fetching files |
| `src/presentation/` | The page in React and Material UI (MUI): `App.tsx`, `main.tsx`, `drawer-scene.ts` (the drawer and the whole present in 3D, the only code that uses three.js), `components/`, `hooks/` and `theme/` (Pine & Ribbon colours, light and dark; `tokens.ts` is the one place they are defined) |
| `tools/check-layers.ts` | The layer check (`npm run check:layers`): code reaches another context only through its `index.ts` and only along the context map's arrows (`docs/domain/context-map.md`); domain uses no other layer; infrastructure serves its own context; the page reaches the core only through Maker Session and the Print Kit; only the page uses React, MUI and three.js, and only Drawer Production the geometry kernel |
| `.oxlintrc.json`, `tools/lint-rules.ts`, `tools/check-file-types.ts` | The lint step (`npm run lint`): browser tests are never retried, the page and the maze worker talk only through their typed messages, React hooks are used correctly, and the site's own code is all TypeScript |
| `site/vendor/manifold/` | The geometry kernel, manifold-3d 4.0.0 (Apache-2.0, see its `LICENSE`), served from the site itself |
| `site/fixed_parts/` | Box, ribbon, twist pin and bow STLs, served unchanged; `thumbs/` holds the base and bow pictures, drawn from them by `tools/render_base_pictures.py` and `tools/render_bow_thumbnails.py` |
| `tools/render_base_pictures.py`, `tools/render_bow_thumbnails.py` | Redraw the base and bow pictures in `site/fixed_parts/thumbs/` from the STLs (numpy, Pillow). Rerun and commit the PNGs when a base or a bow changes. `tools/samples/` holds the dense drawer shown in the dense bases |
| `site/_headers` | Response headers for the static host (Content-Security-Policy: own origin only) |
| `tsconfig.json`, `src/tsconfig.json`, `src/infrastructure/maker-session/worker/tsconfig.json` | The strict type checks, sharing `tsconfig.base.json`: the page (all of `src/`) against what a browser page offers, the maze worker and what it imports against what a browser worker offers, and `test/` and `tools/` against Node. Page or worker code that uses a Node-only feature, or worker code that uses a page-only one, fails the check |
| `test/` | `*.test.ts`: Node tests (the seeds' mazes, headers, static site, unit). `e2e/*.spec.ts`: Playwright browser tests. `support/`: helpers the tests share, and the reporter that saves each browser test run's timings |
| `timings/` | Git-ignored: the timings of each browser test run (see Test below) |
| `test/fixtures/seed-mazes.json` | The maze algorithm's published examples and its fingerprints, for sparse and dense mazes |
| `test/fixtures/golden-mazes.json` | Mazes from the reference generator, for the solution sheet's tests |
| `test/fixtures/reference/` | Reference drawers (seeds 70 and 11893, in each label style), and their mazes, from the reference generator |
| `test/fixtures/logo-outline.json` | The PapaG logo's outline as supplied, which the drawer's stamp is checked against |
| `test/fixtures/fixed-parts.sha256.json` | Fingerprints of the supplied fixed parts and bows |
| `.github/workflows/`, `.github/scripts/` | The checks (`ci.yml`), and the Staging and Release workflows with their scripts: see Release below |
| `wrangler.jsonc` | How Cloudflare serves `site/` |
| `docs/maze-algorithm.md` | How a seed becomes a maze, in plain words with diagrams |
| `docs/domain/` | Domain model, glossary, decisions and delivery plan |
| `reference/` | Git-ignored source material that seeded the repo (reference generator, acceptance suite, spec). Not part of the project and may be missing: see CLAUDE.md |

## Run it locally

```
npm install
npm run serve        # builds, then serves http://127.0.0.1:4173/
npm run build -- --watch   # rebuild on change while serving
```

## Release

The site is live at https://gc-maze.papag.workers.dev/, on Cloudflare's free hosting (`wrangler.jsonc`). Merging to
`main` doesn't change it. Two workflows on GitHub's Actions page do the work, and only the repo's owner can start them:

- **Staging** runs every check on the latest `main`, with the main journey in every browser, and moves the `staging`
  branch there only if they pass. It also runs every night, and stops at once if `staging` is up to date. It never
  changes the live site. If it fails, read why first. Then start it again, or use GitHub's "Re-run failed jobs".
- **Release** puts the site live from `staging`. Choose `main` instead to get past `staging` when a check there fails
  only sometimes. It runs all of those checks again, uploads the new version and checks it at its own address, moves
  the `production` branch forward, makes the version live, then checks the live site. After a release from `main`,
  releasing from `staging` is refused until Staging catches up, because `production` never moves back.

Both branches only ever move forward, without a pull request. Never push to them by hand: it releases nothing, and a
commit that `main` lacks blocks the next run.

If a release fails, the run names the step:

- **Before "Make the new version live":** the live site hasn't changed. Fix the problem, or start Release again.
- **"Make the new version live":** the run puts the previous version back. Start Release again to retry.
- **"Check the live site":** the new version is live and nothing is undone, because the cause may only be a slow rollout.
  Open the site. If it is broken, put the previous version back.

**To put the previous version back:** in the Cloudflare dashboard, open **Workers & Pages > gc-maze > Deployments**,
choose the three dots beside the version you want, then **Rollback**.

**First-time setup:** in the Cloudflare dashboard, open **Workers & Pages > gc-maze > Settings > Domains & Routes** and
turn on **Version URLs**. Release needs them to check a version before it goes live.

Release uses two GitHub Actions secrets, `CLOUDFLARE_API_TOKEN` (limited to the `gc-maze` Worker) and
`CLOUDFLARE_ACCOUNT_ID`. When the token expires, releases fail at the upload and the live site stays up: make a new
token and replace the secret. Don't connect this repo to Cloudflare's own builds, which would skip all of these checks.

## Test

```
npx playwright install chromium firefox webkit   # once
npm test                          # type check, lint, layer check, unit tests, then build and browser tests
npm run test:everything           # the same, with every browser test, and the main journey in every browser
npm run typecheck
npm run lint
npm run check:layers
npm run test:unit
npm run test:e2e
npm run test:e2e -- drawer.spec.ts                      # build, then the browser tests in one file
EVERYTHING=1 npm run test:e2e -- endurance.spec.ts      # the same, for a test or browser left to Staging
```

What runs where:

| When | Browser tests |
| --- | --- |
| `npm test`, a pull request, `main` after a merge | Every one in Chromium, apart from the 50 mazes in one visit (`endurance.spec.ts`). The main journey also at phone size. The mazes of every 32nd seed |
| `npm run test:everything`, Staging, Release | All of them. The main journey (`main-journey.spec.ts`) also in Firefox and in WebKit, Safari's engine, at desktop and phone size, and so do the mazes of every 32nd seed (`every-seed.spec.ts`) |

The Node tests make every 32nd seed's mazes too, and all 65,536 of each kind with `EVERYTHING=1`. To make them all in Node alone:
`EVERYTHING=1 node --test test/every-seed.test.ts` (several minutes).

So a fault in Firefox or WebKit alone shows at Staging, after the merge. If a change may affect them, run
`npm run test:everything` first. The browsers need system libraries, which the sandbox image
(`sandbox/Dockerfile`) installs: rebuild it with `docker compose build` if a browser won't start.
On another machine, use `npx playwright install --with-deps chromium firefox webkit`. CI runs in GitHub
Actions (`.github/workflows/ci.yml`), once for each commit in a pull request; a newer push stops the older run. A branch has
no CI until it has a pull request, nor while the pull request has merge conflicts.

A failed browser test keeps a recording of the run in `test-results/` (CI uploads it with the failed run's
results). Open it with `npx playwright show-trace test-results/<test>/trace.zip`.

No test fails for being slow. Each browser test run saves its timings as one JSON file in `timings/` (git-ignored): how
long each test took, five first runs and the longest time each kept the page busy, with the commit and the machine. To
look for a slowdown, compare files from the same kind of machine at a similar load. CI attaches the file to each run on
GitHub's Actions page (`timings-...`) and keeps it for 90 days. Passing `--reporter` to Playwright turns this off for that run.

Browser tests start their own server for this copy of the project, on a port worked out from the copy's
folder (4200–4999, never 4173), so several worktrees can run them at once. They never reuse a running server.
If the port is already taken, the run stops and says so.

## SHA-256 object IDs

This repository uses SHA-256 commit and object IDs, not SHA-1. Tools that assume 40-character hashes
can fail. `actions/checkout` can't fetch it, so CI checks out with plain git
(see `.github/workflows/ci.yml`). Expect the same from other Actions and integrations, and test
them before you rely on them.

## Claude sandbox

`./claude.sh` runs Claude Code in a container (`sandbox/Dockerfile`, `compose.yaml`; see `--help`).
The container is removed on exit, so check what survives before you change settings inside it:

| Inside the sandbox | Survives a restart? | Writable? |
| --- | --- | --- |
| This repo, including `.git/config` | Yes, it's the host folder | Yes |
| `~/.claude/skills`, this repo's `~/.claude/projects` folder | Yes, host folders | Yes |
| `~/.claude/agents`, `~/.claude/plugins` | Yes, host files | No: edit them on the host |
| `~/.claude/settings.json` | Effort levels only; the rest is copied from the host at each launch | Yes, the host's file is never changed |
| The rest of `~/.claude` (login, history), `~/.cache`, `~/.npm`, `~/.config` | Yes, per-project volumes | Yes |
| `~/.gitconfig`, other home files, installed packages | No | Yes, until restart |

`git` and `gh` both sign in with the token from your host's `github` MCP server, so there is no
`gh auth login` step. What `gh` can do depends on that token's permissions.

Put git settings in the repo (`git config --local`) or in `sandbox/Dockerfile` (`git config --system`),
not `git config --global`.
