# Glossary (ubiquitous language)

| Term | Meaning | Context | Example | Not to be confused with |
|---|---|---|---|---|
| Maker | The gift-giver who uses the site and prints the box | All | | Recipient |
| Recipient | The person who solves the box by feel. Never uses the site | All | | Maker |
| Seed | Whole number 0–65535 that fully determines a maze | Maze Design | 11893 | Seed label (its engraving) |
| Seed entered / Seed used | What the Maker typed vs the seed the maze was made from | Maker Session | Hard picked, 76 used | |
| Position | Drawer place: column (slid sideways 0–4) × row (pulled out 0–14) | Maze Design | (2,0) = Start | Grid cell on the sheet |
| Start | The closed position, centre column, row 0 | Maze Design | | Exit |
| Exit | Last-row position whose groove leads out the back. Never the centre column | Maze Design | column 3 | |
| Route | The unique path from Start to Exit | Maze Design | 44 moves | Solution sheet |
| Move | One step: Right, Left, Out (pull) or In (push) | Maze Design | R, L, O, I | Step (6 mm of travel on the sheet) |
| Push-back | A move that pushes the drawer back in | Maze Design | | |
| Dead end | A position with one opening, other than Start and Exit | Maze Design | | |
| Difficulty | The moves and push-backs asked for, and their meaning. Presets Easy 30/0, Normal 45/5, Hard 50/7, or the Maker's own (Custom). Never below Easy, no upper limit | Maze Design | Close to 45/5 | Size (what a maze has) |
| Meaning | What the numbers asked for mean: *close to* (within 2 moves and 1 push-back; the default) or *at least* (those numbers or more) | Maze Design | At least 50/7 | |
| Range | The fewest and most moves and push-backs a difficulty can give, shown before the maze is made | Maze Design, Maker Session | Close to 45/5 → 43 to 47 moves, 4 to 6 push-backs | |
| First pull | The route starts with a one-step pull from Start. Reveals the seed label. True of every maze | Maze Design, Drawer Production | | |
| Pick by difficulty | Start at a random seed and go through the seeds, wrapping from 65535 to 0, to the first whose size fits the difficulty | Maze Design | Close to Hard from 70 → 74 | |
| Size | A maze's number of moves and push-backs. Each seed has one, known before its maze is made | Maze Design | 44/5 | Dimensions of the drawer |
| No seed fits | A difficulty no maze fits. The page refuses it and suggests numbers that work | Maze Design | Close to 30/12 → try 30/7 | |
| Accepted maze | A typed seed's maze, or a picked maze that fits the difficulty | Maze Design | | Released drawer |
| Drawer | The only printed part that changes between mazes | Drawer Production | | Box shell |
| Box shell | The fixed top and base the drawer slides in | Drawer Production | | Fixed part (its download) |
| Seed label | The seed engraved behind the front panel: binary dots, hex or decimal | Drawer Production | `0010 1110 0111 0101`, `2E75h` | Seed |
| Stamp | The PapaG logo engraved in every drawer's card pocket, seen when the card is taken out | Drawer Production | | Seed label |
| Fit test | A check that the drawer works in the box (route clear … closed mesh) | Drawer Production | Walls block (56) | Acceptance suite |
| Released drawer | A drawer that passed every fit test and may be downloaded | Drawer Production | | Accepted maze |
| Solution sheet | The Maker's printable instructions: map, route, loading note, To open, To close | Solution Guide | | Map preview |
| Map preview | The on-page map. The route is hidden until revealed | Solution Guide | | |
| 3D view | The drawer's own file, shown on the page to turn around before it is printed. Only for a released drawer. It starts on the underside, so the maze is a mirror image of the map preview | Maker Session | | Map preview |
| Present view | The finished present in 3D, beside the full download: the released drawer, closed in its box, with the base and bow picked, each part in its print colour. A slider takes it apart one part at a time, the last one on first. Only for a released drawer | Maker Session | | 3D view (the drawer alone) |
| Step | 6 mm of drawer travel, as counted on the solution sheet | Solution Guide | "Pull out 3 steps" | Move |
| Maze request | A typed seed, or a difficulty; and a label style | Maker Session | | |
| Shared link | The page address after a maze is made. It holds the seed used and label style, and opening it restores them without generating. The Maker can copy or share it while the maze is shown | Maker Session | `?seed=70&label=hex` | |
| Re-engrave | Remake the drawer of the maze shown in another label style. The seed and maze stay the same | Maker Session | Binary dots → Hex | Generate (asks for a maze) |
| Run | One press of Generate, or one re-engraving, through to release or failure | Maker Session | | |
| Fixed part | Box top, base, ribbon and twist pin, the same for every maze | Print Kit | | Drawer |
| Base option | One of three bases: hidden floor, small window or open floor. Each shows more of the maze from below; the maze and drawer stay the same. All have the PapaG logo engraved underneath. Print only one | Print Kit | Small window | Difficulty (a different maze) |
| Bow option | One of ten bows, known by name. Print only one | Print Kit | Holly (two files) | |
| Reference generator | The Python generator that is the source of truth for the drawer, box and solution sheet; no longer for mazes | External | | |
| Acceptance suite | External tests that check downloaded drawers from their geometry | External | | Fit test |
