# Glossary (ubiquitous language)

| Term | Meaning | Context | Example | Not to be confused with |
|---|---|---|---|---|
| Maker | The gift-giver who uses the site and prints the box | All | | Recipient |
| Recipient | The person who solves the box by feel. Never uses the site | All | | Maker |
| Maze kind | *Sparse* (5 × 15 positions) or *dense* (7 × 22, about twice as many). Chosen before the difficulty. Both go in a box of the same size, but a drawer fits only a base of its own kind | Maze Design | Dense, seed 70 | Difficulty (how many moves) |
| Seed | Whole number 0–65535 that fully determines one sparse and one dense maze | Maze Design | 11893 | Seed label (its engraving) |
| Seed entered / Seed used | What the Maker typed vs the seed the maze was made from | Maker Session | Hard picked, 71 used | |
| Position | Drawer place: column (slid sideways 0–4, dense 0–6) × row (pulled out 0–14, dense 0–21) | Maze Design | (2,0) = Start, dense (3,0) | Grid cell on the sheet |
| Start | The closed position, centre column, row 0 | Maze Design | | Exit |
| Exit | Last-row position whose groove leads out the back. Never the centre column | Maze Design | column 3 | |
| Route | The unique path from Start to Exit | Maze Design | 23 moves | Solution sheet |
| Move | One slide in one direction, however far: right, left, out (pull) or in (push) | Maze Design | "Pull out 3 steps" is one move | Step (one position on the sheet) |
| Push-back | A move that pushes the drawer back in | Maze Design | | |
| Place to go wrong | A position on the route, before the exit, with an opening off it. Deep when a false path from it goes on for 3 positions or more | Maze Design | | Dead end |
| Dead end | A position with one opening, other than Start and Exit | Maze Design | | |
| Difficulty | The moves asked for, and their meaning. Presets Easy 20, Normal 30, Hard 40 (dense 50, 70, 90), or the Maker's own (Custom). Never below 18 (dense 40), no upper limit | Maze Design | Close to 30 | |
| Meaning | What the number asked for means: *close to* (within 2 moves; the default) or *at least* (that many or more) | Maze Design | At least 40 | |
| Range | The fewest and most moves a difficulty can give, shown before the maze is made | Maze Design, Maker Session | Close to 30 → 28 to 32 moves | |
| First pull | The route's first move is a pull from Start. It reveals the seed label: with its first step, or in a dense maze its first two. True of every maze | Maze Design, Drawer Production | | |
| Pick by difficulty | Start at a random seed and go through the seeds, wrapping from 65535 to 0, to the first whose number of moves fits the difficulty | Maze Design | Close to Hard from 70 → 71 | |
| No seed fits | A difficulty no maze fits. The page refuses it and suggests a number that works | Maze Design | Close to 51 → try 48 | |
| Accepted maze | A typed seed's maze, or a picked maze that fits the difficulty | Maze Design | | Released drawer |
| Drawer | The only printed part that changes between mazes | Drawer Production | | Box shell |
| Box shell | The fixed top and base the drawer slides in | Drawer Production | | Fixed part (its download) |
| Seed label | The seed engraved behind the front panel: binary dots, hex or decimal | Drawer Production | `0010 1110 0111 0101`, `2E75h` | Seed |
| Stamp | The PapaG logo engraved in every drawer's card pocket, seen when the card is taken out | Drawer Production | | Seed label |
| Ear | A small triangle over a corner of the card pocket. Four of them hold the card in when the box is turned over | Drawer Production | 5.5 mm along both walls | |
| Finger notch | A half-round opening in each long wall of the card pocket, to grip the card and lift it out | Drawer Production | | |
| Fit test | A check that the drawer works in the box (route clear … closed mesh) | Drawer Production | Walls block (56, dense 126) | Acceptance suite |
| Released drawer | A drawer that passed every fit test and may be downloaded | Drawer Production | | Accepted maze |
| Solution sheet | The Maker's printable instructions: map, route, how to load the card and drawer, To open, To close | Solution Guide | | Map preview |
| Map preview | The on-page map. The route is hidden until revealed | Solution Guide | | |
| 3D view | The drawer's own file, shown on the page to turn around before it is printed. Only for a released drawer. It starts on the underside, so the maze is a mirror image of the map preview | Maker Session | | Map preview |
| Present view | The finished present in 3D, beside the full download: the released drawer, closed in its box, with the base and bow picked, each part in its print colour. A slider takes it apart one part at a time, the last one on first. Only for a released drawer | Maker Session | | 3D view (the drawer alone) |
| Step | One position of drawer travel, 6 mm or 4 mm in a dense maze, as counted on the solution sheet | Solution Guide | "Pull out 3 steps" | Move |
| Maze request | A typed seed, or a difficulty; and a label style | Maker Session | | |
| Shared link | The page address after a maze is made. It holds the seed used, the label style and, for a dense maze, its kind, and opening it restores them without generating. The Maker can copy or share it while the maze is shown | Maker Session | `?seed=70&label=hex` | |
| Re-engrave | Remake the drawer of the maze shown in another label style. The seed and maze stay the same | Maker Session | Binary dots → Hex | Generate (asks for a maze) |
| Run | One press of Generate, or one re-engraving, through to release or failure | Maker Session | | |
| Fixed part | Box top, base, ribbon and twist pin, the same for every maze of a kind. Only the base differs between kinds | Print Kit | | Drawer |
| Base option | One of three bases for the maze's kind: hidden floor, small window or open floor. Each shows more of the maze from below; the maze and drawer stay the same. All have the PapaG logo engraved underneath. Print only one | Print Kit | Small window | Difficulty (a different maze) |
| Bow option | One of ten bows, known by name. Print only one | Print Kit | Holly (two files) | |
| Reference generator | The Python generator that is the source of truth for the drawer, box and solution sheet; no longer for mazes | External | | |
| Acceptance suite | External tests that check downloaded drawers from their geometry | External | | Fit test |
