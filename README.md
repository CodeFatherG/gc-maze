# gc-maze

A free, static website for the **Secret Present Box**: a 3D-printed present whose drawer opens only
when the recipient solves a hidden maze by feel. The Maker enters a seed and gets an accepted maze,
identical to the reference generator's, that starts with the pull that reveals its seed number, and a
drawer to print that has passed every fit test in the box.

Everything runs in the visitor's browser. The site makes no requests to any other site.

## Layout

| Path | What it is |
| --- | --- |
| `site/` | The site, plain static files with no build step |
| `site/maze/maze.js` | Maze Design: layout, exit choice, stats, the difficulty gate and search (pure, no DOM) |
| `site/session/session.js` | Maker Session: reading the seed, plain-language messages |
| `site/drawer/` | Drawer Production: models the drawer and box shell, writes the STL and runs the fit tests (no DOM) |
| `site/download/zip.js` | Maker Session: one zip with every file for the present |
| `site/vendor/manifold/` | The geometry kernel, manifold-3d 4.0.0 (Apache-2.0, see its `LICENSE`), served from the site itself |
| `site/maze-worker.js` | Runs maze requests, the drawer and its fit tests off the page's main thread |
| `site/print-kit/` | Print Kit: the bow catalogue and the bow picker |
| `site/fixed_parts/` | Box, ribbon and bow STLs, served unchanged; `thumbs/` holds the bow pictures |
| `tools/render_bow_thumbnails.py` | Redraws `site/fixed_parts/thumbs/` from the bow STLs (numpy, Pillow). Rerun and commit the PNGs when a bow changes |
| `site/_headers` | Response headers for the static host (Content-Security-Policy: own origin only) |
| `test/` | `*.test.mjs`: Node tests (golden mazes, headers, unit). `e2e/*.spec.mjs`: Playwright browser tests |
| `test/fixtures/golden-mazes.json` | Golden mazes from the reference generator |
| `test/fixtures/reference/` | Reference drawers (seeds 70, 11893) and box top from the reference generator |
| `test/fixtures/fixed-parts.sha256.json` | Fingerprints of the supplied fixed parts and bows |
| `docs/domain/` | Domain model, glossary, decisions and delivery plan |

## Run it locally

```
npm install
npm run serve        # http://127.0.0.1:4173/
```

## Test

```
npx playwright install chromium   # once
npm test                          # unit + golden tests, then browser tests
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
