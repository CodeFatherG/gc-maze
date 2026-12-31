# Business rules

What the site must always do. Code and tests refer to these rules by number, so a number is never reused. BR-10 and BR-24
were withdrawn when typed seeds came to be used as they are
([decision 0004](decisions/0004-picking-by-difficulty-starts-at-a-random-seed-and-wraps.md)).

The *Maker* makes the gift and uses the site. The *Recipient* solves the box and never sees the site. The
[glossary](glossary.md) explains the other terms.

## Mazes

Owned by [Maze Design](contexts/maze-design.md). Background: decisions
[0004](decisions/0004-picking-by-difficulty-starts-at-a-random-seed-and-wraps.md),
[0005](decisions/0005-the-site-has-its-own-maze-algorithm.md),
[0008](decisions/0008-a-move-is-one-slide.md),
[0009](decisions/0009-a-maze-is-sparse-or-dense.md) and
[0010](decisions/0010-difficulty-is-how-hard-a-maze-is-to-solve-blind.md).

| Rule | | Example |
| --- | --- | --- |
| BR-1 | A seed is a whole number from 0 to 65535: 16 bits, so it fits the engraved label. The Maker can type it in any label style: sixteen ones and zeros, with or without spaces, are binary; a number that starts or ends with `h`, or starts with `0x`, is hex; any other is decimal. | 70 is fine, 70000 is refused. `0010 1110 0111 0101`, `2E75h` and `0x2E75` are 11893, `2E75` is refused |
| BR-2 | Every seed gives one sparse and one dense maze. The same seed and kind always give the same maze, exit, stats and drawer. The mazes are the site's own, not the reference generator's. | Sparse seed 12345 is Normal: 10 moves, 1 push-back, 16 wrong slides past a turn |
| BR-3 | Every position can be reached, and there is exactly one route between any two. | Sparse, 5 × 15: 74 openings, 56 walls. Dense, 7 × 22: 153 and 126 |
| BR-4 | The route starts with the drawer closed, in the centre column. | (2,0), or (3,0) when dense |
| BR-5 | The exit is in the last row and never in the centre column. The seed picks it from the others. | |
| BR-6 | *Moves* are slides in one direction, however far, without the pull that takes the drawer out. *Push-backs* are the moves that push the drawer in. *Wrong slides past a turn* are slides in the false paths that go straight on where the route turns. | |
| BR-7 | The Maker picks Easy, Normal (the default) or Hard, and Expert for a dense maze. Leaving dense with Expert chosen picks Hard, and the page says so. A typed seed's difficulty shows as soon as it is typed: a level, or between two. | Sparse seed 70 is between Easy and Normal |
| BR-8 | Every maze is as hard as its seed says, by the limits in [the algorithm](../maze-algorithm.md). Its first move is a pull, and the drawer can always come out two steps from closed, so it can show the whole seed. A typed seed is used as is, whatever its difficulty. | |
| BR-9 | A pick by level starts at a random seed and takes the first seed of that level, wrapping from 65535 to 0. Every level has seeds, so a pick never fails. | |
| BR-19 | A drawer is judged at the level the Maker chose. | An Easy drawer is checked as Easy, not as Normal |

## Drawers

Owned by [Drawer Production](contexts/drawer-production.md).

| Rule | | Example |
| --- | --- | --- |
| BR-11 | The seed is engraved behind the drawer's front panel as binary dots (the default), hex or decimal. It is hidden when the drawer is closed, shows once the drawer is pulled out a little, and reads back as the seed used. | 11893 is `0010 1110 0111 0101`, or `2E75h` |
| BR-12 | A drawer can be downloaded only if it passes every fit test: logic, route clear, exit clear, walls block, no sideways escape, no second exit, no over-push, first pull clear, no lift, closed mesh. A failure blocks every download and names the test. | |
| BR-13 | The test summary says how many walls blocked. | Always 56, or 126 for a dense drawer |
| BR-28 | Every drawer has the PapaG logo stamped upright in the middle of its card pocket. It never changes the maze, the fit or the seed label. | 19 mm across, 0.4 mm deep, at least 0.6 mm of floor left over a groove |
| BR-30 | Every drawer holds a standard gift card in, also upside down, with a 5.5 mm ear in each corner of the pocket. A finger notch in each long wall makes the card easy to lift out. Neither changes the maze, the fit, the seed label or the stamp. | Wherever the card slides or turns, two opposite ears each cover at least 0.8 mm² of it |

## Solution

Owned by [Solution Guide](contexts/solution-guide.md).

| Rule | | Example |
| --- | --- | --- |
| BR-15 | The solution sheet shows the map, the route, the difficulty and stats, how to load the card and drawer, the steps to open, and the steps to close (the opening steps reversed). Steps in the same direction are merged. With the cash cover picked, the sheet says how to fold and load a banknote instead of a card, with a small drawing of the folds. | "Pull out 3 steps" |
| BR-16 | The map on the page hides the route until the Maker asks to see it. | |

## Box parts

Owned by [Print Kit](contexts/print-kit.md). Background: decision [0007](decisions/0007-the-box-snaps-together.md).

| Rule | | Example |
| --- | --- | --- |
| BR-38 | Every part prints with 10% gyroid infill, Arachne walls, avoid crossing walls and no skirt. The box top, box base and drawer have small brim ears on their outer corners in the print project, to hold them flat, and no other part has a brim. The separate files have no ears, so the print notes say how to add them, and to snap them off before the box goes together. Everything else comes from the slicer's own 0.20 mm preset for the printer. No part needs supports. Any printer with a bed of at least 120 × 120 mm, a 0.4 mm nozzle and PLA can print them all. The print notes and the print project say the same. | The drawer has six ears, 10 mm across, and none is over a groove or the way out of the maze |
| BR-14 | Only the drawer changes between mazes of a kind. A base takes only drawers of its own kind, sparse or dense. The box top, ribbon, twist pin, disc, gift tags, tag strap, cash cover and bows suit every maze. | |
| BR-23 | There are ten bows, and the Maker prints one. Every bow pushes onto the twist pin without glue and can be swapped. A disc, a gift tag or a tag strap fills the 1.2 mm between the ribbon and the bow, so the bow sits firmly. Bows also fit a box with the older, 14 mm pin, which takes none of them. | Holly is two files: the leaves and the berry cap |
| BR-27 | There are three bases for each kind, and the Maker prints one: hidden floor (the default), small window or open floor. They differ only in the window, and never change the maze or the drawer. | |
| BR-39 | The Maker picks no gift tag (the default), a tag under the bow or a hanging tag. Either tag is blank, to write a name on with a pen, or has a name engraved (BR-42). It fits with every bow and never covers the seed label. The tag under the bow takes the place of the disc, comes out towards the front right corner and lies on the lid. At least 95% of its face shows, and it stays inside the lid. The hanging tag hangs down the right side of the box from a strap, which takes the place of the disc and lies along the ribbon. Its own weight brings it to rest at a slant of 20°, and it comes off the hook only when turned well to the side. Either can be added, swapped or taken off later by pulling off the bow; a hanging tag can be swapped without that. The choice lasts for the visit: the link doesn't hold it. | |
| BR-42 | A name can be engraved on either gift tag, 0.4 mm deep, reading the right way round on the present. It has up to two lines, broken where the Maker presses Enter, or at a space where that makes the letters larger. The letters are as large as fits, up to the height of the tag's panel ÷ φ² (φ is the golden ratio), and a name that would need capitals under 2.8 mm is refused. Letters of European languages written in the Latin alphabet, Vietnamese, digits and simple punctuation can be engraved. Anything else is refused by name, never left out. The name is engraved by itself once typing pauses, and moves along when the Maker picks the other tag. A name that can't be engraved holds back only the files that hold the tag: the full download, the print project and the tag's own file. The same name always gives the same file, in every browser. The name lasts for the visit: the link doesn't hold it. | "Olivia" has capitals 5.9 mm high under the bow. "Charlotte" fits there, but is too long for the hanging tag |
| BR-40 | Extras are optional parts, each picked on its own. The only one is the cash cover, which holds one folded banknote in the drawer in place of a gift card. It is the size of a card and 0.8 mm thick, with the PapaG logo in the middle of its top, as it hides the drawer's own. The drawer's ears hold it as they hold a card, over a folded note up to 0.4 mm thick. A note is folded in thirds, or in quarters if it is still wider than the cover. In quarters it can be slightly thicker than that, which bows the cover a little. Picking an extra adds it to the full download, the print project, the 3D view and the print notes, without making the maze again. The choice lasts for the visit: the link doesn't hold it. | |
| BR-31 | A present has two print colours: the box colour, for the box top, base, twist pin, drawer and cash cover, and the ribbon colour, for the ribbon, disc, tag strap and bow. Colours set by an occasion have names. Any colour the Maker picks is called by its code. Two bows keep their own colours: the snowflake is white, and holly has green leaves and red berries. Gift tags are always white. Colours never change the maze or any part file, only the pictures, the 3D views and the words, print notes included. | "Your own colour (#3A7BD5)" |
| BR-32 | The Maker picks one of eight occasions, which sets both colours, and can then change either one. Picking another occasion sets both again. It is Christmas, green and red, until the Maker picks another. The choice lasts for the visit: the link doesn't hold it. | Easter is lilac and yellow |
| BR-33 | A birthday asks for a favourite colour in a popup, which picking Birthday again brings back. The box takes it, and the ribbon and bow take whichever of ten strong colours is nearest to its opposite on a colour wheel made for the eye: red, orange, gold, yellow, green, teal, sky blue, blue, purple or pink. Lilac, blush pink and kraft brown are left out, as softer versions of purple, pink and orange. White, silver, black and greys have no opposite and get gold. The painter's wheel has red opposite green, which would look like Christmas again. | Blue gets gold, pink gets teal |
| BR-29 | Every file the Maker downloads is licensed CC BY-NC-SA 4.0: free to share and remix with credit, under the same licence, not for sale. The credit is "Gift Card Slide & Seek by PapaG (CodeFatherG)". The full download, the page, the solution sheet, the print notes and the print project say so. The site's source code is not covered. | `LICENSE.txt` in the zip |

## Links and downloads

Owned by [Maker Session](contexts/maker-session.md).

| Rule | | Example |
| --- | --- | --- |
| BR-17 | The page's link holds the seed used, always in decimal, the label style and, if dense, the kind of the last maze made. Opening it fills them in, but makes nothing until the Maker presses Generate. A good seed is always accepted, with binary dots if the style is unknown. A bad seed gets a notice and the defaults. | `?seed=70&label=hex&maze=dense` |
| BR-18 | Downloads that depend on the maze are named after its kind and the seed used, and a print project after its printer too. | `3_Card_drawer_sparse_seed70.stl`, `Print_project_dense_seed70_Prusa_MK4S.3mf` |
| BR-25 | One zip holds everything for the present: the drawer, the solution sheet, the box parts with the chosen base and the chosen tag or the disc, the chosen bow, any extras, the print notes and the licence, and a print project if the Maker picked a printer. If a part doesn't load or the project can't be made, nothing is saved. Every file in the zip can also be downloaded on its own, print project included. A download asked for while a name is being engraved waits for it, and holds that name even if the Maker then types another. The solution sheet can be printed straight from the page too. | `Gift_Card_Slide_and_Seek_sparse_seed70.zip` holds 10 files. Holly, a hanging tag, the cash cover and a print project each add one |
| BR-26 | Downloads belong to the latest run only. A failed fit test blocks them all. Starting another run withdraws them until a new drawer passes, also a zip still being put together. While there is nothing to download, the page says why, and its Customise and Download steps are locked (BR-41). | |
| BR-34 | The Maker can pick their printer under Your gift box, once there is a drawer. It is optional, starts empty and lasts for the visit. The list holds printers of 11 well-known brands with one 0.4 mm nozzle and a rectangular bed. A project for a Bambu Lab printer is for Bambu Studio, and any other is for OrcaSlicer. | "ender 3 se" finds the Creality Ender-3 V3 SE |
| BR-35 | With a printer picked, the full download also holds one print project with every part of the present in it once. Each plate holds one colour, so no plate needs a colour change, and there are as few plates as the layout finds. A gift tag usually adds one, for its white. A plate is named after its parts, as in the print notes, then its colour, and no two have the same name. "Box" means the box top, base, drawer and twist pin are all on it; "Ribbon and bow" means the ribbon, the whole bow and any disc or tag strap are. A list of more than three, with either of those as one, is cut to two and how many more parts there are. | Green and red with a rosette takes 4 plates on an A1 mini and 2 on a P1S: "Box (green)" and "Ribbon and bow (red)" |
| BR-36 | In a print project, every part is unchanged and lies as its own file does, or turned a quarter on the bed. Parts, brim ears included, are at least 4 mm apart, and at least 2 mm from the bed's edge and from any area where the printer can't print. A part may lie in another's hollow only in a project for Bambu Studio, as OrcaSlicer warns that such parts may collide. | |
| BR-37 | A print project names the slicer's own presets for the printer, a 0.20 mm print and plain PLA, and changes only the settings in BR-38. The brim ears are the slicer's own, so the Maker can move or delete them. It holds no G-code, so the Maker slices it. | |
| BR-41 | The page leads the Maker through three steps: Maze, Customise and Download. Each has sections, and at most one step, and one section in it, is open at a time. Customise and Download are locked until a drawer passes every fit test, and again whenever the downloads are withdrawn, but what the Maker picked is kept. A closed step or section says what was picked or made in it, or why it is locked. Your gift box says the printer, if one is picked, and the maze it is for. A step opens again at the section it was left at. A maze made with Generate opens Check your maze, unless the Maker is already choosing the next one. | Customise says "Green and red · Hidden floor · No tag · Rosette", and Your gift box "Prusa MK4S · Dense, Expert, seed 71" |

## The whole site

| Rule | |
| --- | --- |
| BR-20 | Nothing leaves the visitor's device, and the site contacts no other site. The name on a gift tag is never in an address, a file's name or the text inside a file, and the site doesn't store it. |
| BR-21 | The site costs nothing to host. All the work happens on the visitor's device. |
| BR-22 | Making and testing a maze should take under 3 seconds on a mid-range phone and under 1 second on a desktop. The page stays responsive and shows progress, and 50 mazes in a row don't slow it down. |
