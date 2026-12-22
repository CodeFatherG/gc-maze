# gc-maze

A free, static website for the **Secret Present Box**: a 3D-printed present whose drawer opens only
when the recipient solves a hidden maze by feel. The Maker enters a seed and gets an accepted maze,
identical to the reference generator's, that starts with the pull that reveals its seed number, and a
drawer to print that has passed every fit test in the box.

Everything runs in the visitor's browser. The site makes no requests to any other site.

## Layout

| Path | What it is |
| --- | --- |
| `site/` | The published site: plain static files. `npm run build` adds `site/build/app.js` (git-ignored) |
| `site/index.html` | Page shell: loads the bundle; says the site needs JavaScript when it is off |
| `src/` | The page in React and Material UI (MUI), bundled by `tools/build.mjs` (esbuild) |
| `src/theme/tokens.js` | Pine & Ribbon colours, light and dark: the one place they are defined |
| `src/theme/theme.js` | The MUI theme built from them; dark mode follows the device |
| `src/run/` | One maze run at a time: run state (pure) and the worker hook |
| `site/maze/maze.js` | Maze Design: layout, exit choice, stats, the difficulty gate and search (pure, no DOM) |
| `site/session/session.js` | Maker Session: reading the seed, plain-language messages |
| `site/drawer/` | Drawer Production: models the drawer and box shell, writes the STL and runs the fit tests (no DOM) |
| `site/download/zip.js` | Maker Session: one zip with every file for the present |
| `site/vendor/manifold/` | The geometry kernel, manifold-3d 4.0.0 (Apache-2.0, see its `LICENSE`), served from the site itself |
| `site/maze-worker.js` | Runs maze requests, the drawer and its fit tests off the page's main thread |
| `site/print-kit/` | Print Kit: the bow catalogue |
| `site/fixed_parts/` | Box, ribbon and bow STLs, served unchanged; `thumbs/` holds the bow pictures |
| `tools/render_bow_thumbnails.py` | Redraws `site/fixed_parts/thumbs/` from the bow STLs (numpy, Pillow). Rerun and commit the PNGs when a bow changes |
| `site/_headers` | Response headers for the static host (Content-Security-Policy: own origin only) |
| `test/` | `*.test.mjs`: Node tests (golden mazes, headers, static site, unit). `e2e/*.spec.mjs`: Playwright browser tests |
| `test/fixtures/look-baseline/` | Frozen copy of the #15 page; the look test compares the site with it |
| `test/fixtures/golden-mazes.json` | Golden mazes from the reference generator |
| `test/fixtures/reference/` | Reference drawers (seeds 70, 11893) and box top from the reference generator |
| `test/fixtures/fixed-parts.sha256.json` | Fingerprints of the supplied fixed parts and bows |
| `docs/domain/` | Domain model, glossary, decisions and delivery plan |

## Run it locally

```
npm install
npm run serve        # builds, then serves http://127.0.0.1:4173/
npm run build -- --watch   # rebuild on change while serving
```

## Publish

The host builds the page, then serves `site/` as plain files (no server code):

- Build command: `npm ci && npm run build`
- Publish folder: `site/`

## Test

```
npx playwright install chromium   # once
npm test                          # unit + golden tests, then build and browser tests
npm run test:unit
npm run test:e2e
```

Browser tests need Chromium's system libraries. The sandbox image (`sandbox/Dockerfile`) installs them.
On another machine, use `npx playwright install --with-deps chromium`. CI runs everything in GitHub
Actions (`.github/workflows/ci.yml`).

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
| `~/.claude/agents`, `~/.claude/plugins`, `~/.claude/settings.json` | Yes, host files | No: edit them on the host |
| The rest of `~/.claude` (login, history), `~/.cache`, `~/.npm`, `~/.config` | Yes, per-project volumes | Yes |
| `~/.gitconfig`, other home files, installed packages | No | Yes, until restart |

Put git settings in the repo (`git config --local`) or in `sandbox/Dockerfile` (`git config --system`),
not `git config --global`.
