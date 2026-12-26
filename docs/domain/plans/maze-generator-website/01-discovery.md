# Discovery: Gift Card Slide & Seek website

Source material: the reference spec, the box's readme and print settings, the reference generator and the acceptance
suite's readme.

## Problem and why it matters

The gift box is a 3D-printed present that hides a gift card in a drawer. The drawer only comes out
once the recipient solves a hidden maze by feel. Today a new maze can only be made by someone who can run the
Python reference generator and install its geometry libraries. As a result each box has one fixed solution and
can't easily be reused or given again.

**Value after:** anyone with a 3D printer can turn a seed into a new maze that has been checked and is ready to print,
for free, in the browser. A new maze in the same box needs only a new drawer, made from another seed.

## Actors

| Actor | Goal |
|---|---|
| **Maker** (the gift-giver; uses the site) | Get a drawer for a new maze that is guaranteed to fit, plus the solution, without installing anything. |
| **Recipient** (solves the box; never uses the site) | Solve the maze by feel. The seed number shows after the first pull. Never sees the solution. |
| **Reference generator** (external, source of truth for the drawer and sheet) | Defines the correct geometry and solution for a maze. The site must match it exactly. The mazes are the site's own (decision 0005). |
| **Acceptance suite** (external) | Checks the downloaded drawers from their geometry alone. |

## Business outcomes (observably true when done)

1. A Maker enters any seed, or picks a difficulty, and gets a maze. The site states which seed was used.
2. Any seed gives one maze, the same everywhere and always. For a given maze, the drawer and sheet match the reference generator's.
3. A drawer can only be downloaded after every fit test has passed. A failure names the test and blocks all downloads.
4. The Maker can download the drawer and the solution sheet, and print the sheet. Each file name includes the seed used.
5. A link reproduces the same maze and drawer (seed used, label style).
6. The fixed parts (box, ribbon, twist pin, ten bows) and the print notes are available on the same page.
7. The site costs nothing to run, keeps all work on the visitor's device and contacts no other site.
8. Generating and testing a maze takes under 3 s on a mid-range phone and under 1 s on a desktop, and the page never freezes.

**Deadline:** every capability in the spec is live before Christmas 2026 (about 5 days from 2026-12-20).

## Out of scope

Accounts, saving mazes on a server, a 3D viewer (an optional extra later), changing box dimensions or grid size,
payment, and changes to the physical box, the reference generator or the acceptance suite.

## Event storm (happy path, then failures)

| # | Domain event | Triggered by | Rules | Info needed | Notes |
|---|---|---|---|---|---|
| 1 | Maze Request Composed | Set difficulty or type a seed, each clearing the other; set label ← Maker, or Open shared link ← Maker | BR-1, BR-7, BR-17 | Link inputs | Opening a link doesn't generate (BR-17) |
| 2 | Random Seed Picked | Pick random seed ← Maker | BR-1 | | |
| 3 | Maze Generation Requested | Generate ← Maker | BR-1 | Request | Generate is unavailable while a run is in progress |
| 4 | Maze Laid Out | Policy: whenever generation is requested, lay out the maze for the current seed | BR-2, BR-3, BR-4 | Seed | Deterministic |
| 5 | Exit Chosen | Policy: whenever a maze is laid out | BR-5, BR-6 | Maze | |
| 6a | Maze Accepted | Policy: gate | BR-8, BR-19 | Stats, difficulty | |
| 6b | *(Seed Skipped, withdrawn: a pick goes by each seed's number of moves and makes one maze, decision 0005)* | | | | |
| 6d | No Seed Fits | No maze fits the difficulty | BR-9 | | Error, with numbers that work (decision 0006) |
| 7 | Drawer Modelled | Policy: whenever a maze is accepted | BR-11, BR-14 | Maze, exit, label style | |
| 8a | Fit Test Passed | Policy: whenever a drawer is modelled, run every fit test | BR-12, BR-13 | Drawer, box shell | Reports the count of blocking walls (56) |
| 8b | Fit Test Failed | Same | BR-12 | Which test | Blocks every download |
| 9 | Drawer Released | Policy: whenever every fit test has passed | BR-12, BR-24 | | Results, stats, test summary, map preview |
| 10 | Solution Revealed | Show solution ← Maker | BR-16 | | Preview only |
| 11 | Drawer Downloaded | Download drawer ← Maker | BR-12, BR-18 | | |
| 12 | Solution Sheet Downloaded / Printed | Download sheet / Print sheet ← Maker | BR-15, BR-18 | | |
| 13 | Bow Chosen | Choose bow ← Maker | BR-23 | Ten bow options | Shows only the files for that bow |
| 14 | Fixed Part Downloaded | Download fixed part ← Maker | BR-14 | | |

## Business rules catalogue

| ID | Rule | Example | Kind | Source |
|---|---|---|---|---|
| BR-1 | A seed is a whole number from 0 to 65535 (16 bits, so it fits the engraved label). | 70 ok. 70000 refused. | Constraint | Spec 3.1 |
| BR-2 | Every seed gives one sparse and one dense maze, and the same seed and kind always give the same maze, exit, stats and drawer. They are the site's own mazes, not the reference generator's. | Sparse seed 11893 → 21 moves, no push-backs, 11 dead ends | Invariant | Decisions 0005, 0008, 0009 |
| BR-3 | A maze is perfect: on its grid (sparse 5 × 15, dense 7 × 22) every position can be reached, and there is exactly one route between any two positions (74 openings and 56 walls between neighbours, dense 153 and 126). | | Invariant | Spec 4.2, 6; decision 0009 |
| BR-4 | The route starts at the closed position: centre column, not pulled out. | Start (2,0), dense (3,0) | Invariant | Spec 4; decision 0009 |
| BR-5 | The exit is in the last row and never straight ahead (never the centre column). The exit with the highest score wins, where score = moves + push-backs. A tie goes to the lowest column. | | Calculation | Decision 0008 |
| BR-6 | Stats: moves = slides in one direction on the route, however far each goes; push-backs = the moves that push the drawer back in; places to go wrong = positions on the route, before the exit, with an opening off it; dead ends = positions with one opening, excluding the start and the exit. | | Calculation | Decision 0008 |
| BR-7 | Difficulty presets: Easy (20 moves, dense 50), Normal (30, dense 70; the default), Hard (40, dense 90). The Maker can edit the number (Custom), but never below 18 (dense 40), the fewest any maze of that kind has, and says what it means: close to (within 2 moves; the default) or at least. The page shows the range they give. There is no upper limit: a demand no maze fits ends in No Seed Fits. | 17 moves → refused under the field. At least 49 moves → allowed, no seed fits | Constraint | Decisions 0008, 0009; Maker decisions 2026-12-20, 2026-12-22 |
| BR-8 | Every maze has 18 to 48 moves (dense 40 to 100) and is as hard as its moves say (longest slide, places to go wrong, deep false paths), and its first move is a pull from closed, which reveals the seed: with its first step, or its first two in a dense maze. A pick by difficulty accepts only a maze that fits the chosen number and its meaning. A typed seed is used as is. | Close to Normal from 71 lands on 72 (seed 71 has 42 moves). Typed seed 71 is used. | Invariant | Spec 4.4; decisions 0005, 0006, 0008, 0009 |
| BR-9 | A pick by difficulty starts at a random seed, goes through the seeds, wrapping from 65535 to 0, and uses the first that fits the difficulty. When no maze fits, nothing runs: the page says so and suggests the most a maze of that kind has: 48 moves, or 100. | Close to Hard from 65535 lands on 3. Close to 51 → try 48 | Policy | Decisions 0004, 0005, 0006, 0008, 0009 |
| BR-10 | Withdrawn 2026-12-22: a typed seed is used as is, so nothing is rejected as too easy (decision 0004). | | | |
| BR-11 | The seed is engraved behind the drawer's front panel in the chosen style (binary dots by default, hex or decimal). It is hidden when the drawer is closed, shows after the first pull, and must read back as the seed used. | 11893 binary → `0010 1110 0111 0101`; hex → `2E75h` | Invariant | Spec 5.2 |
| BR-12 | A drawer is released for download only if every fit test passes: logic, route clear, exit clear, walls block, no sideways escape, no second exit, no over-push, first pull clear, no lift, closed mesh. A failure blocks every download and names the failed test. | | Invariant | Spec 3.1, 6 |
| BR-13 | The test summary reports how many walls blocked. For a correct drawer that is always 56, or 126 for a dense one. | | Calculation | Spec 6; decision 0009 |
| BR-14 | Only the drawer changes between mazes of a kind. The box base also differs between sparse and dense, and a drawer works only with a base of its own kind. The box top, ribbon, twist pin and bows are the same for every maze. | | Invariant | Spec 9; decision 0009 |
| BR-15 | The solution sheet shows the map, the route, the stats, a loading note (how to put the card in, then the direction and steps to slide the drawer, from the exit column's distance to the centre), "To open" steps with repeated moves merged, and "To close" (the opening steps reversed and inverted). | "Pull out 3 steps" | Calculation | Spec 8 |
| BR-16 | The on-page map hides the solution route until the Maker asks to show it. | | Policy | Spec 3.1 |
| BR-17 | The seed used, the label style and, if dense, the kind of the last maze made are kept in the link. Opening a link restores them but doesn't generate until the Maker presses Generate. A good seed is always accepted, with binary dots when the style is unknown; a bad seed gets a notice and the defaults. | `?seed=70&label=hex`, `?seed=70&label=hex&maze=dense` | Policy | Spec 3.2; Maker decision 2026-12-22 (#8); decision 0009 |
| BR-18 | Downloaded files are named after the kind of maze and the seed actually used. | `3_Card_drawer_sparse_seed70.stl`, `Solution_sheet_dense_seed70.png` | Constraint | Spec 3.3; decision 0009 |
| BR-19 | A drawer is acceptable at the difficulty the Maker chose. Easy drawers are checked against Easy's moves, not Normal's, and with the meaning the Maker chose. | Close to Easy, 22 moves → acceptable | Invariant | Maker decision 2026-12-20; decision 0006 |
| BR-20 | Nothing leaves the visitor's device and the site contacts no other site. | | Constraint | Spec 1 |
| BR-21 | The site costs nothing to host and does all its work on the visitor's device. | | Constraint | Spec 1, 10 |
| BR-22 | Generating and testing takes under 3 s on a mid-range phone and under 1 s on a desktop. The page stays responsive and shows progress. 50 generations in a row don't degrade it. | | Constraint | Spec 5, 11 |
| BR-23 | There are ten bow options and the Maker prints only one. Every bow fits the same box. Every bow pushes onto the twist pin and can be swapped; nothing is glued. Holly is two files (green leaves, a red berry cap). | | Constraint | Spec 9; decision 0007 |
| BR-24 | Withdrawn 2026-12-22: there is no search from a typed seed; every result shows the seed used and asks the Maker to note it (decision 0004). | | | |
| BR-25 | The Maker downloads everything for the present as one zip, named after the seed used, once the base and bow are chosen: the drawer, the solution sheet, the four box parts with the chosen base, the chosen bow, the print notes for them and the licence. If a part doesn't load, nothing is saved. The drawer and the sheet can also be downloaded on their own. | `Gift_Card_Slide_and_Seek_seed70.zip` with the rosette holds 9 files; with holly, 10 | Policy | Maker decisions 2026-12-21 (#4), 2026-12-22 (#5, #13, #40), 2026-12-22 (#49), 2026-12-23 (#48, #82) |
| BR-26 | Downloads belong to the latest run only: a failed fit test blocks them all, and starting another run withdraws the previous ones, also a zip still being put together, until a new drawer is released. While there is nothing to download, the page says why. | | Invariant | Maker decisions 2026-12-21 (#4), 2026-12-22 (#13) |
| BR-27 | There are three bases and the Maker prints only one: hidden floor (the default), small window or open floor. They differ only in the window in the floor, and never change the maze or the drawer. | | Constraint | Maker decision 2026-12-22 (#49) |
| BR-28 | Every drawer has the maker's stamp, the PapaG logo, upright in the middle of its card pocket, whatever the maze or label style. It never changes the maze, the fit or the seed label. | 19 mm across, 0.4 mm deep, at least 0.6 mm of floor left over a groove | Invariant | Maker decision 2026-12-23 (#72) |
| BR-29 | Every file the Maker downloads is licensed CC BY-NC-SA 4.0: free to share and remix with credit, under the same licence, not for sale. The credit is "Gift Card Slide & Seek by PapaG (CodeFatherG)". The full download, the page, the solution sheet and the print notes say so. The site's source code is not covered. | `LICENSE.txt` in the zip | Policy | Maker decision 2026-12-23 (#82) |
| BR-30 | Every drawer holds a standard gift card in, also upside down, with an ear in each corner of its card pocket, one size for all: 5.5 mm. A finger notch in each long wall makes the card easy to lift out. They never change the maze, the fit, the seed label or the stamp. | Wherever the card slides or turns, two opposite ears each cover at least 0.8 mm² of it | Invariant | Maker decision 2026-12-23 (#88) |

## Hotspots / open questions

| # | Question | Affects | Status |
|---|---|---|---|
| H1 | The acceptance suite defaults to ≥45/≥5, but the site offers Easy | BR-19 | Answered: test at the chosen level |
| H2 | Should search wrap past 65535? | BR-9 | Answered: no, stop as in the spec |
| H3 | Can Advanced values go below Easy or above what any seed can reach? | BR-7, BR-9 | Answered: Easy floor, no ceiling → BR-7 |
| H4 | What is the minimum release before Christmas? | Slicing | Answered: the full spec (core, solution sheet, fixed parts + bows, options & sharing) |
| H5 | Who owns the hosting account and the address the site lives at? | Outcome 7 | Open (parked to the release slice) |
| H6 | Should the box designer's source folder be committed to this repo as reference material? | Traceability | Answered: no (2026-12-22). It is git-ignored in `reference/`, never named in committed files, and deleted once no longer needed |
