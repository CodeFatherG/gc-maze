# Maker Session

Everything between the Maker and the rest: it takes the request, shows progress, explains problems in plain words, and
hands over the link and the files.

The rules are under [Links and downloads](../business-rules.md#links-and-downloads).

## How it behaves

**The steps of the page.** There are three, and one is open at a time: Maze (Your maze, Check your maze), Customise (Colour, Base,
Gift tag, Bow) and Download (Your gift box, Print notes). Customise and Download stay locked until a drawer passes. The Maker opens
and closes them, but a maze made with Generate opens Check your maze by itself. Your maze stays open after a problem, to
change the choice or try again, and while the Maker is already choosing the next maze. Which step is open lasts for the visit and isn't in the link.

**Asking for a maze.** The Maker picks a kind, sparse at first, then a level or a seed. Choosing one clears the other. With
neither, Generate asks for one. The seed can be typed as any drawer shows it: in binary, hex or decimal. Only one run goes on
at a time. How the run went is said just below Your maze, and pressing Generate brings that on screen. If Maze is closed by then,
a screen reader is still told. On a phone,
Generate stays at the bottom of the screen while Your maze is open.

**Changing the label style.** Choosing another style while a maze is shown makes that maze's drawer again. The maze stays on
screen, and the downloads are withdrawn until the new drawer passes. If something breaks, the maze stays, to try again.

**Sharing.** The address of the page is the link to the last maze made. The share button opens the share menu on a phone or
tablet that has one, and copies the link everywhere else. A link that names no kind means sparse, so links from before dense
mazes still open.

**The drawer in 3D (Check your maze).** It shows by itself, except on a phone. There the Maker opens it, and it stays open for later
drawers until closed. It shows the underside, where the maze is, so it is a mirror image of the map.

**The whole present in 3D (Your gift box).** The drawer in its box, with the chosen base, bow, gift tag and extras. It loads when it
comes on screen, or on a phone when the Maker opens it. A slider takes it apart in this order: drawer, bow, disc or gift
tag (a hanging tag with its strap), ribbon, twist pin, box top. The drawer comes straight out, through the pin, where a real one has to follow its maze.
The cash cover lies in the drawer and comes out with it. Choosing another base, bow, tag or extra keeps the angle and how far apart it is. Reset, or a new drawer, puts it back together.

**The name on the gift tag (Customise).** Once a tag is picked, the Maker can type a name for it. There is no button: it is engraved when
typing pauses for 0.6 seconds, or as soon as the Maker leaves the box, and a picture shows the tag with its name. Each name gets a worker
of its own, which ends when the tag is made or the Maker types on. A download asked for meanwhile waits, and gets the name it was asked
with. The 3D view shows the blank tag until the name is ready. If the name can't be engraved, the page says why, and the files that hold
the tag are off until the name is changed or cleared. The other files can still be saved.

**Extras (Your gift box).** Ticking the cash cover changes the print notes, the solution sheet, the 3D view and what the full download holds.
The maze and drawer stay as they are: each run already made a sheet for a card and one for cash.

**The files.** Your gift box lists every file of the full download, and pressing one saves only that file. The list says
when the print project can't be made, and the other files can still be saved.

**The print project (Your gift box).** Picking a printer adds one file to the full download, which opens in the Maker's slicer with the
plates and settings ready. Once the box and bow files have loaded, a worker of its own starts, lays out the parts the zip holds,
and ends when the file is made. If it can't be made, nothing is saved, and the Maker can clear the printer to get the other
files. OrcaSlicer knows only the printers its owner has set up, so the page says to do that first.

**Messages.** Every refusal or failure says what happened and what to do next.

## In the code

| Folder or file | What it does |
| --- | --- |
| `src/domain/maker-session/session.ts` | Reads the typed seed in any of its three formats, and holds the page's messages |
| `…/link.ts` | Writes and reads the shared link |
| `…/run-state.ts` | What the page shows during and after a run, and why a step is locked |
| `…/gift-box.ts` | What the full download holds, as the page lists it |
| `…/print-project.ts` | What a print project is made from, its file name and the words about it |
| `…/gift-tag-name.ts` | What the Maker is told about the name on the gift tag |
| `…/present.ts` | The parts of the 3D present, and the order they come off |
| `…/views.ts` | The results as plain data for the page |
| `src/application/maker-session/run.ts` | One run: the maze, then the drawer, then the two sheets |
| `src/application/maker-session/choose-run.ts` | Turns a request into a run or a refusal |
| `src/application/maker-session/gift-box.ts` | Puts the full download together, or makes one file of it |
| `src/application/maker-session/print-project.ts` | Makes a print project from the part files |
| `src/application/maker-session/engrave-name.ts` | Makes the file of a gift tag with a name |
| `src/infrastructure/maker-session/worker/` | The maze, print project and gift tag workers, and the typed messages between them and the page |
| `src/infrastructure/maker-session/` | The zip, the 3MF and gift tag files, and fetching and saving files |
