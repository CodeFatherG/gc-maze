# Glossary (ubiquitous language)

| Term | Meaning | Context | Example | Not to be confused with |
|---|---|---|---|---|
| Maker | The gift-giver who uses the site and prints the box | All | | Recipient |
| Recipient | The person who solves the box by feel. Never uses the site | All | | Maker |
| Seed | Whole number 0–65535 that fully determines a maze | Maze Design | 11893 | Seed label (its engraving) |
| Seed entered / Seed used | What the Maker typed vs the seed that actually passed | Maker Session | 42 entered, 70 used | |
| Position | Drawer place: column (slid sideways 0–4) × row (pulled out 0–14) | Maze Design | (2,0) = Start | Grid cell on the sheet |
| Start | The closed position, centre column, row 0 | Maze Design | | Exit |
| Exit | Last-row position whose groove leads out the back. Never the centre column | Maze Design | column 3 | |
| Route | The unique path from Start to Exit | Maze Design | 58 moves | Solution sheet |
| Move | One step: Right, Left, Out (pull) or In (push) | Maze Design | R, L, O, I | Step (6 mm of travel on the sheet) |
| Push-back | A move that pushes the drawer back in | Maze Design | | |
| Dead end | A position with one opening, other than Start and Exit | Maze Design | | |
| Difficulty | Minimum moves and minimum push-backs. Presets Easy 30/0, Normal 45/5, Hard 50/7, or the Maker's own (Custom). Never below Easy, no upper limit | Maze Design | | |
| First pull | The route starts with a one-step pull from Start. Reveals the seed label. Required for a pick by difficulty unless the Maker unticks it; never checked for a typed seed | Maze Design, Drawer Production | | |
| Pick by difficulty | Start at a random seed and try each seed once, wrapping from 65535 to 0, until one meets the difficulty | Maze Design | Hard from 70 → 1131 | |
| No seed fits | A pick by difficulty that no seed can meet | Maze Design | 65 moves | |
| Accepted maze | A typed seed's maze, or a picked maze that meets the difficulty (and has a first pull if asked) | Maze Design | | Released drawer |
| Drawer | The only printed part that changes between mazes | Drawer Production | | Box shell |
| Box shell | The fixed top and base the drawer slides in | Drawer Production | | Fixed part (its download) |
| Seed label | The seed engraved behind the front panel: binary dots, hex or decimal | Drawer Production | `0010 1110 0111 0101`, `2E75h` | Seed |
| Fit test | A check that the drawer works in the box (route clear … closed mesh) | Drawer Production | Walls block (56) | Acceptance suite |
| Released drawer | A drawer that passed every fit test and may be downloaded | Drawer Production | | Accepted maze |
| Solution sheet | The Maker's printable instructions: map, route, loading note, To open, To close | Solution Guide | | Map preview |
| Map preview | The on-page map. The route is hidden until revealed | Solution Guide | | |
| Step | 6 mm of drawer travel, as counted on the solution sheet | Solution Guide | "Pull out 3 steps" | Move |
| Maze request | A typed seed, or a difficulty (with or without a first pull); and a label style | Maker Session | | |
| Shared link | Link that restores the seed used and label style without generating (#8) | Maker Session | | |
| Run | One Generate press through to release or failure | Maker Session | | |
| Fixed part | Box top, base and ribbons, the same for every maze | Print Kit | | Drawer |
| Bow option | One of ten bows, A–J. Print only one | Print Kit | J holly (two files) | |
| Reference generator | The Python generator that is the source of truth | External | `maze_drawer.py` | |
| Acceptance suite | External tests that check downloaded drawers from their geometry | External | | Fit test |
