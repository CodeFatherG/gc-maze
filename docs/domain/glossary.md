# Glossary

The words the site, the code and these docs use. *Not to be confused with* names the nearest wrong word.

| Term | Meaning | Context | Example | Not to be confused with |
|---|---|---|---|---|
| Maker | The gift-giver who uses the site and prints the box | All | | Recipient |
| Recipient | The person who solves the box by feel. Never uses the site | All | | Maker |
| Maze kind | *Sparse* (5 × 15 positions) or *dense* (7 × 22, about twice as many). Chosen before the level. Both go in a box of the same size, but a drawer fits only a base of its own kind | Maze Design | Dense, seed 70 | Difficulty |
| Seed | A whole number from 0 to 65535. It decides one sparse and one dense maze | Maze Design | 11893 | Seed label (its engraving) |
| Seed entered / Seed used | What the Maker typed, in binary, hex or decimal, vs the seed the maze was made from | Maker Session | Hard picked, 42 used; `2E75h` entered, 11893 used | |
| Position | Drawer place: column (slid sideways 0–4, dense 0–6) × row (pulled out 0–14, dense 0–21) | Maze Design | (2,0) = Start, dense (3,0) | |
| Start | The closed position, centre column, row 0 | Maze Design | | Exit |
| Exit | Last-row position whose groove leads out the back. Never the centre column | Maze Design | column 3 | |
| Route | The unique path from Start to Exit | Maze Design | 23 moves | |
| Move | One slide in one direction, however far: right, left, out (pull) or in (push). The pull that takes the drawer out is not counted | Maze Design | "Pull out 3 steps" is one move | Step (one position on the sheet) |
| Push-back | A move that pushes the drawer back in | Maze Design | | |
| Wrong slide past a turn | A slide in a false path that goes straight on where the route turns, so the hand passes the turn without noticing. The page and sheet count them all | Maze Design | 16 in sparse seed 12345 | Push-back |
| Difficulty | How hard a maze is to solve blind. The seed alone decides it: a level, or between two levels | Maze Design | Between Easy and Normal | |
| Level | What the Maker picks: Easy, Normal or Hard, and Expert for a dense maze. Equally hard in both kinds | Maze Design | Normal | Difficulty (may lie between two levels) |
| First pull | The route's first move is a pull from Start, which reveals the seed label. The drawer can always come out two steps from closed, which a dense one needs to show the whole label | Maze Design, Drawer Production | | |
| Pick by level | Start at a random seed and go through the seeds, wrapping from 65535 to 0, to the first of the level chosen | Maze Design | | |
| Accepted maze | The maze a request ends with, before its drawer is made | Maze Design | | Released drawer |
| Drawer | The only printed part that changes between mazes | Drawer Production | | Box shell |
| Box shell | The fixed top and base the drawer slides in | Drawer Production | | Fixed part (what the Maker downloads) |
| Seed label | The seed engraved behind the front panel: binary dots, hex or decimal | Drawer Production | `0010 1110 0111 0101`, `2E75h` | Seed |
| Stamp | The PapaG logo engraved in every drawer's card pocket, seen when the card is taken out | Drawer Production | | Seed label |
| Ear | A small triangle over a corner of the card pocket. Four of them hold the card in when the box is turned over | Drawer Production | 5.5 mm along both walls | |
| Finger notch | A half-round opening in each long wall of the card pocket, to grip the card and lift it out | Drawer Production | | |
| Fit test | A check that the drawer works in the box (all ten are in [BR-12](business-rules.md#drawers)) | Drawer Production | Walls block (56, dense 126) | Acceptance suite |
| Released drawer | A drawer that passed every fit test and may be downloaded | Drawer Production | | Accepted maze |
| Solution sheet | The Maker's printable instructions: map, route, how to load the card or the cash and the drawer, To open, To close | Solution Guide | | Map preview |
| Map preview | The on-page map. The route is hidden until revealed | Solution Guide | | |
| 3D view | The drawer's own file, shown on the page to turn around before it is printed. Only for a released drawer. It starts on the underside, so the maze is a mirror image of the map preview | Maker Session | | Map preview |
| Present view | The finished present in 3D, beside the full download: the released drawer, closed in its box, with the base, bow, tag and extras picked, each part in its print colour. A slider takes it apart one part at a time, the last one on first; a hanging tag comes off on its strap. Only for a released drawer | Maker Session | | 3D view (the drawer alone) |
| Step | One position of drawer travel, 6 mm or 4 mm in a dense maze, as counted on the solution sheet | Solution Guide | "Pull out 3 steps" | Move |
| Maze request | A typed seed, or a level; and a label style | Maker Session | | |
| Shared link | The page address after a maze is made. It holds the seed used, the label style and, for a dense maze, its kind, and opening it restores them without generating. The Maker can copy or share it while the maze is shown | Maker Session | `?seed=70&label=hex` | |
| Re-engrave | Remake the drawer of the maze shown in another label style. The seed and maze stay the same | Maker Session | Binary dots → Hex | Generate (asks for a maze) |
| Run | One press of Generate, or one re-engraving, through to release or failure | Maker Session | | |
| Disc | The thin ring that goes over the twist pin, between the ribbon and the bow. It fills the 1.2 mm the pin leaves there, so the bow sits firmly. A gift tag or a tag strap takes its place | Print Kit | | Base option |
| Gift tag | A white tag, blank to write a name on with a pen, or with an engraved name. The Maker picks none, one that comes out from under the bow and lies on the lid, or a hanging tag | Print Kit | | Seed label |
| Hanging tag | A gift tag that hangs down the right side of the box from the hook on its strap, resting at a slant of 20° | Print Kit | | Gift tag under the bow |
| Engraved name | The name the Maker types for the gift tag, cut into its face on one or two lines | Print Kit | "Mum & Dad" | Seed label (engraved in the drawer) |
| Tag strap | The strip in the ribbon colour that a hanging tag hangs from. It goes over the twist pin in place of the disc and lies along the ribbon to the lid's right edge, where it ends in a hook | Print Kit | | Ribbon |
| Fixed part | Box top, base, ribbon, twist pin, and disc or gift tag with its strap if it has one, the same for every maze of a kind. Only the base differs between kinds | Print Kit | | Drawer |
| Base option | One of three bases for the maze's kind: hidden floor, small window or open floor. Each shows more of the maze from below; the maze and drawer stay the same. All have the PapaG logo engraved underneath. Print only one | Print Kit | Small window | Difficulty (a different maze) |
| Extra | An optional part the Maker adds to the present, each picked on its own. The cash cover is the only one | Print Kit | Cash cover | Fixed part (always needed) |
| Cash cover | A stiff, thin sheet the size of a gift card. The drawer's ears hold it over one folded banknote, in place of a card | Print Kit | | Box top |
| Bow option | One of ten bows, known by name. Print only one | Print Kit | Holly (two files) | |
| Print colour | One of the present's two colours: the box colour, or the ribbon colour, which the disc, the tag strap and the bow share. The gift tag takes neither: it is always white | Print Kit | Lilac box, yellow ribbon and bow | The page's own colours |
| Occasion | What the present is for. It sets both print colours, and the Maker can then change either | Print Kit | Wedding, white and silver | |
| Printer | A printer the Maker can pick, with its bed and the names of its slicer's presets | Print Kit | Bambu Lab A1 mini | |
| Slicer | The program that turns parts into instructions for a printer: Bambu Studio or OrcaSlicer | External | | Printer |
| Print project | One 3MF file that opens in the slicer with every part of the present laid out and the settings made. Only for the printer picked | Maker Session | `Print_project_sparse_seed70_Prusa_MK4S.3mf` | The full download (the zip it comes in) |
| Brim ear | A thin disc round an outer corner, printed with the first layer to hold the corner flat and snapped off afterwards. The box top, box base and drawer have them | Print Kit | 10 mm across | Ear (holds the card) |
| Plate | What prints in one go: parts of one colour, laid out on the bed. It is named after its parts, then its colour | Print Kit | "Box top and twist pin (green)" | Bed (the printer's own surface) |
| Reference generator | The Python program that decides how the drawer, box and solution sheet should be. It no longer decides the mazes | External | | |
| Acceptance suite | External tests that check downloaded drawers from their geometry | External | | Fit test |
