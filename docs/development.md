# Working on the code

## Layout

The site is TypeScript, with a page in React and Material UI (MUI). esbuild bundles it into `site/`, a folder of plain
static files.

| Folder | What is in it |
| --- | --- |
| `src/` | The site's code, by layer and then by context (below) |
| `site/` | What gets published. `npm run build` adds the bundles, which git ignores |
| `site/fixed_parts/` | The box, ribbon, twist pin, disc, gift tag (one with a strap), cash cover and bow files, and their pictures in `thumbs/` |
| `site/vendor/manifold/` | The geometry kernel, manifold-3d 4.0.0 (Apache-2.0) |
| `site/vendor/dosis/` | The licence of Dosis (OFL), the font of names on gift tags. The letters are in `src/domain/print-kit/tag-letters.ts` |
| `test/` | Node tests (`*.test.ts`), browser tests (`e2e/*.spec.ts`), shared helpers (`support/`) and [recorded data](../test/fixtures/README.md) (`fixtures/`) |
| `tools/` | The build, the code checks, the scripts that draw the part pictures and make the letters for gift tags, and the [virtual print check](#checking-how-a-part-prints) |
| `.github/` | CI, and the Staging and Release workflows |
| `docs/` | These pages |

`src/` has four layers:

| Layer | What it does |
| --- | --- |
| `domain/` | The rules, with no page and no files |
| `application/` | Puts the rules to work: runs a request, releases a drawer, builds the download |
| `infrastructure/` | Deals with the outside: the geometry kernel, the canvas, the three workers, zip, 3MF and files |
| `presentation/` | The page |

Inside the first three layers, each folder is a context, one part of the product. The [context map](domain/context-map.md)
shows how they connect. A context's page lists its files:

- [Maze Design](domain/contexts/maze-design.md)
- [Drawer Production](domain/contexts/drawer-production.md)
- [Solution Guide](domain/contexts/solution-guide.md)
- [Print Kit](domain/contexts/print-kit.md)
- [Maker Session](domain/contexts/maker-session.md)

`npm run check:layers` fails when an import breaks one of these rules:

- A context uses another only where the context map allows it, and only through that context's `index.ts`.
- The domain uses no other layer. Infrastructure serves only its own context.
- The page reaches the rest only through Maker Session and the Print Kit.
- Only the page uses React, MUI and three.js. Only Drawer Production and the Print Kit use the geometry kernel.

A few more things to know:

- **Mazes and drawers are made in a web worker, print projects in another and names on gift tags in a third**
  (`src/infrastructure/maker-session/worker/`), so the page never freezes.
- **three.js is big**, so only `drawer-scene.ts` uses it, and the page loads that file only once there is a drawer to show.
- **Importing a module must do nothing**, except for the four entry points (`presentation/main.tsx` and the three workers).
  `package.json` marks the code free of side effects so that the bundler can drop what the page doesn't use.
- **The page's colours** are defined in one place, `src/presentation/theme/tokens.ts`. The colours to print in are in
  `src/domain/print-kit/colours.ts`.
- **When a base or bow changes**, redraw its picture with `tools/render_base_pictures.py` or
  `tools/render_bow_thumbnails.py` (Python, numpy and Pillow) and commit the PNGs. The gift tag's pictures also show the box top,
  ribbon, disc and rosette bow: when one of those, a tag or the strap changes, run `tools/render_tag_pictures.py`.

## Checks and tests

`npm test` runs these in order, and CI runs the same:

| Command | What it checks |
| --- | --- |
| `npm run typecheck` | Strict types. Page code can't use Node features, and worker code can't use page features either |
| `npm run lint` | Oxlint with a few rules of our own, and that all of the site's code is TypeScript |
| `npm run check:layers` | The import rules above |
| `npm run test:unit` | The Node tests |
| `npm run test:e2e` | Builds the site, then runs the browser tests |

To run the browser tests in one file: `npm run test:e2e -- drawer.spec.ts`.

### Everyday runs leave some tests out

| | `npm test`, pull requests, `main` | `npm run test:everything`, Staging, Release |
| --- | --- | --- |
| Browser tests in Chromium | All but `endurance.spec.ts` (50 mazes in one visit) | All |
| Main journey at phone size | Chromium | Chromium, Firefox, WebKit |
| Main journey at desktop size | Chromium | Chromium, Firefox, WebKit |
| Mazes made in the browser | Every 32nd seed, in Chromium | Every 32nd seed, in all three |
| Mazes made in Node | Every 32nd seed | Every seed |

WebKit is Safari's engine. A fault in Firefox or WebKit alone shows only at Staging, after the merge, so if a change may
affect them, run `npm run test:everything` first. It needs all three browsers:

```
npx playwright install --with-deps chromium firefox webkit
```

To run one of the tests that everyday runs leave out, set `EVERYTHING=1`:

```
EVERYTHING=1 npm run test:e2e -- endurance.spec.ts
EVERYTHING=1 node --test test/every-seed.test.ts      # every seed's mazes; takes several minutes
```

### When a browser test fails

It keeps a recording in `test-results/`. CI uploads the recording with the failed run's results.

```
npx playwright show-trace test-results/<test>/trace.zip
```

Browser tests start a server of their own, on a port from 4200 to 4999 worked out from the project folder's path, so
several worktrees can run them at once. If the port is taken, the run stops and says so.

### Looking for a slowdown

No test fails for being slow. Each browser test run saves its timings as a JSON file in `timings/` (git-ignored): how long
each test took, five first runs and the longest time each kept the page busy, five downloads with a print project, with the commit and the machine. Compare
files from the same kind of machine at a similar load. CI attaches the file to each run (`timings-...`) and keeps it for
90 days. Passing `--reporter` to Playwright turns this off for that run.

### CI

CI runs once for each commit in a pull request, and a newer push stops the older run. A branch has no CI until it has a
pull request, nor while the pull request has merge conflicts.

## Checking how a part prints

`tools/virtual_print.py` slices a part and measures the result, so a fit that is too tight or a wall that won't print shows
up before anyone prints it. The [CAD rules](cad-rules.md#virtual-print) list the limits.
The [Claude sandbox](#claude-sandbox) has everything it needs.

```
python3 tools/virtual_print.py site/fixed_parts/6_Bow_star.stl      # one part, or several
python3 tools/virtual_print.py new.stl --as dense-drawer            # when the file's name doesn't say what it is
python3 tools/virtual_print.py --faults                             # checks that every limit notices a broken part
```

It lists each limit as passed or failed, with the measured value. The exit status is 0 when every limit passed, 1 when one
failed and 2 when a part couldn't be checked.

| Limit | Drawer | Base | Any other part |
| --- | --- | --- | --- |
| Clearance between the grooves and the pin | Yes | Yes | |
| Maze walls, grooves and the roof over them | Yes | | |
| The pin's size and shape | | Yes | |
| Bridges, ledges, slopes and thin details | Yes | Yes | Yes |

- **A pass doesn't replace a test print.** PrusaSlicer stands in for the owner's slicer, with the line widths of a Bambu Lab
  A1 mini.
- **It can't tell whether a drawer has the right maze**, only that its grooves make one. The site's fit tests check the maze.
- **If you change the grooves or the pin** in `drawer.ts`, change the sizes at the top of the tool too. The tool measures
  against a base and a sample drawer for each kind of maze, named in `MAZES`. Put a new sample drawer in `tools/samples/` and
  point `MAZES` at it, leaving `test/fixtures/` as it is. Then run `--faults`.
- `npm test` and CI don't run it, so they need no slicer.

## SHA-256 commit IDs

This repo uses SHA-256 commit IDs, not SHA-1, so tools that expect 40-character hashes can fail. `actions/checkout` can't
fetch it, so CI checks out with plain git (`.github/workflows/ci.yml`). Test any other Action or integration before you
rely on it.

## Claude sandbox

`./claude.sh` runs Claude Code in a container that already has the system libraries the test browsers need.
`./claude.sh --help` lists its options. If a browser won't start in it, rebuild the image with
`docker compose build`.

The container is removed on exit, so check what survives before you change settings inside it:

| Inside the sandbox | Survives a restart? | Writable? |
| --- | --- | --- |
| This repo, including `.git/config` | Yes, it's the host folder | Yes |
| `~/.claude/skills`, this repo's `~/.claude/projects` folder | Yes, host folders | Yes |
| `~/.claude/agents`, `~/.claude/plugins` | Yes, host files | No: edit them on the host |
| `~/.claude/settings.json` | Effort levels only; the rest is copied from the host at each launch | Yes, the host's file is never changed |
| The rest of `~/.claude` (login, history), `~/.cache`, `~/.npm`, `~/.config` | Yes, per-project volumes | Yes |
| `~/.gitconfig`, other home files, installed packages | No | Yes, until restart |

`git` and `gh` both sign in with the token from your host's `github` MCP server, so you don't need `gh auth login`. What
`gh` can do depends on that token's permissions.

Put git settings in the repo (`git config --local`) or in `sandbox/Dockerfile` (`git config --system`), not in
`git config --global`.
