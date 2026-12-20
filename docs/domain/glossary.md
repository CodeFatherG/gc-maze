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
| Difficulty | Minimum moves and minimum push-backs. Presets Easy 30/0, Normal 45/5, Hard 50/7. Never below Easy | Maze Design | | |
| First pull | The route starts with a one-step pull from Start. Reveals the seed label | Maze Design, Drawer Production | | |
| Search | Trying the next seeds upward until one is acceptable. Stops at 65535 | Maze Design | 2 → 70 | |
| Accepted maze | A maze that meets the difficulty and has a first pull | Maze Design | | Released drawer |
| Drawer | The only printed part that changes between mazes | Drawer Production | | Box shell |
| Box shell | The fixed top and base the drawer slides in | Drawer Production | | Fixed part (its download) |
| Seed label | The seed engraved behind the front panel: binary dots, hex or decimal | Drawer Production | `0010 1110 0111 0101`, `2E75h` | Seed |
| Fit test | A check that the drawer works in the box (route clear … closed mesh) | Drawer Production | Walls block (56) | Acceptance suite |
| Released drawer | A drawer that passed every fit test and may be downloaded | Drawer Production | | Accepted maze |
| Solution sheet | The Maker's printable instructions: map, route, loading note, To open, To close | Solution Guide | | Map preview |
| Map preview | The on-page map. The route is hidden until revealed | Solution Guide | | |
| Step | 6 mm of drawer travel, as counted on the solution sheet | Solution Guide | "Pull out 3 steps" | Move |
| Maze request | Seed, difficulty, search, label style | Maker Session | | |
| Shared link | Link that restores a maze request without generating | Maker Session | `?seed=70&d=normal&search=1&label=binary` | |
| Run | One Generate press through to release or failure | Maker Session | | |
| Fixed part | Box top, base and ribbons, the same for every maze | Print Kit | | Drawer |
| Bow option | One of ten bows, A–J. Print only one | Print Kit | J holly (two files) | |
| Reference generator | The Python generator that is the source of truth | External | `maze_drawer.py` | |
| Acceptance suite | External tests that check downloaded drawers from their geometry | External | | Fit test |
