# CAD rules

Rules for changing printed geometry: the drawer, which the code makes, and the box parts in `site/fixed_parts/`. If a rule
blocks a change, say so and ask. Don't work around it.

The sizes here match the code and the part files. Figures marked † can't be checked from this repo: they come from the
owner's test prints, or are rough estimates where the text says so.

## Print limits

The [print settings](domain/business-rules.md#box-parts) are in BR-38, and the parts must print on any printer it allows.
Fits are proven on the owner's Bambu Lab A1 mini, with a 0.4 mm nozzle and PLA.

- **No supports:** no overhang more than 45° from vertical, and no bridge longer than 12 mm.
- **Layer heights:** in new geometry, bridge undersides, roofs, pin tops and steps sit at a multiple of 0.2 mm. Existing
  parts break this in several places, such as the sparse pin's top at z 4.3.
- **No glue and no hardware:** every joint is printed, and pushes on, snaps or twists.
- **One colour per part**, so no part needs a multi-colour printer.
- **Fit:** the owner's printer runs about 0.10 mm tight†. A sliding fit needs about 0.40 mm of clearance once printed†. Judge
  a fit on the virtual print, not on the CAD shape.
- **Small features:** walls of 0.8 mm and up print fully†, and a 0.6 mm wall prints as one 0.46 mm line†. Pins of 0.9 mm and
  up print round†. A 0.7 mm pin prints as 0.8 mm†, and a 0.6 mm pin doesn't print†.
- **First layer:** the drawer prints with its maze down, and the squashed first layer narrows the mouths of the grooves.
  Allow 0.10 mm for each edge†.
- **Which way up:** each part prints the way its file loads.

| Part | On the bed |
| --- | --- |
| Drawer | Grooves down |
| Box top | Open side down |
| Base | Upright, pegs up |
| Ribbon | Upside down |
| Twist pin | Lying flat |
| Disc | Flat, the wide end of its slot on the bed |
| Gift tag under the bow | Face down, the wide end of its slot on the bed |
| Tag strap | Flat, lugs up, the wide end of its slot on the bed |
| Hanging tag | Face down |
| Cash cover | Flat, logo up |
| Bows | Hub down |

Keep test prints cheap and quick: print a small piece with only the feature in question, not a whole part.

## Design limits

- **Nothing gives the box away.** On the closed box, nothing shows the maze, the seed or a joint. The window and open-floor
  bases are the exception: they show the maze on purpose (BR-27). The joints between base and top never show from outside.
  The small hook that a hanging tag hangs from may show.
- **The stamp stays subtle.** Don't enlarge the PapaG logo unless asked, and never use the wordmark.
- **Sparse and dense don't mix.** A drawer fits only a base of its own kind (BR-14).
- **Shared parts stay byte-identical** unless the change is about them: the box top, ribbon, twist pin, disc, gift tags,
  tag strap, cash cover and bows suit both kinds.
- **1.2 mm under the bow.** The twist pin leaves exactly this much between the ribbon and a bow, and the disc, the gift
  tag or the tag strap fills it. Anything else that goes there must be 1.2 mm thick too, or the bow rocks or doesn't click on.
- **The gift tag under the bow stays inside the lid**, even pushed and turned as far as its slot allows. A lug under it, in the corner
  between two arms of the ribbon, keeps it from turning more than about 3°.
- **The hanging tag balances at its slant.** Its weight is right below the hook, so it rests at 20° by itself. Moving or
  resizing anything on it moves its weight: measure it again. The tag goes on and comes off the hook only when turned well past 45°.
- **The cash cover is a card.** It is 53.98 × 85.6 × 0.8 mm, so the drawer's four ears hold it as they hold a gift card. The pocket
  is 1.2 mm deep under the ears, which leaves 0.4 mm for the folded banknote. If the pocket or the ears change, check the cover again.
  It hides the drawer's stamp, so it has the same one in the middle of its top, which leaves 0.4 mm under it. Don't cut deeper: the
  cover bends there when it clicks in.
- **The tag strap can't swing.** A lug on each side of the ribbon keeps it from turning more than 3°.

## Fixed box sizes

Changing any of these means a new box, so ask first. All but the card are in `src/domain/drawer-production/drawer.ts`, and the
numbers of columns and rows are in `src/domain/maze-design/grid.ts`.

| Size | Value |
| --- | --- |
| Box width | 97 mm: the drawer's body, its side travel and 0.8 mm, plus two 5.5 mm walls |
| Drawer's side travel | Exactly 24 mm, over an odd number of columns, with the closed position in the middle |
| Distance between columns | 24 mm ÷ (columns − 1): 6.0 mm for 5 columns, 4.0 for 7, 3.0 for 9, 2.4 for 11, 2.0 for 13. Any other widens the box |
| Rows | y 7.0 to 91.0 mm, so the distance between rows is 84 mm ÷ (rows − 1) |
| Drawer | 97.0 × 99.5 × 5.0 mm, with a body 61.2 mm wide |
| Base floor | z 2.4 |
| Gap over the drawer | 0.4 mm |
| Card pocket | 56.0 × 87.5 mm, 1.8 mm deep (z 3.2 to 5.0) |
| Card (ISO ID-1) | 85.60 × 53.98 × 0.76 mm, corner radius 3.18 mm. The thickest standard card is 0.84 mm |

Heights (z) in the drawer are from its own underside. Heights in the box are from the underside of the base.

## The two grids

| | Sparse, 5 × 15 | Dense, 7 × 22 |
| --- | --- | --- |
| Start | (2, 0) | (3, 0) |
| Centre of column c, row r | x = −(c − 2) × 6, y = 7 + 6r | x = −(c − 3) × 4, y = 7 + 4r |
| Groove | 4.0 mm wide, roof at z 2.2 | 2.45 mm wide, roof at z 1.6 |
| Wall between grooves | 2.0 mm, 56 in a maze | 1.55 mm, 126 in a maze |
| Floor over a groove | 1.0 mm, or 0.6 mm under the stamp | 1.6 mm, or 1.2 mm under the stamp |
| Pin in the base | Round, 3.4 mm across, z 2.4 to 4.3 | Square, 1.85 mm, sides along the grid, z 2.4 to 3.6 |
| Room over the pin | 0.3 mm | 0.4 mm |
| Pin still in the groove when the drawer is lifted 0.4 mm | 1.5 mm | 0.8 mm |
| Steps out that show the whole seed label | 1 (6 mm) | 2 (8 mm) |

In both, the pin stands at (0, 7.0), the grooves are cut from the underside, and the exit runs out of the drawer's back.
There is exactly one route between any two positions.

**Strength.** The groove is the pin plus its clearance, so a finer grid leaves thinner walls. A wall's strength grows with
the square of its thickness, and a pin's with the cube of its width. A square pin is about 1.7 times as strong as a round one
of the same width, and shallow grooves shorten the lever on both. In a dense drawer, a rough model gives about 34 N for a
wall and 44 N for the pin†, about half of a sparse one. With columns 3.0 mm apart or less, nothing gets above about 12 N†.
These are estimates: nothing has been pull-tested†.

## On every drawer

- **Ears:** a triangle over each corner of the card pocket, level with the drawer's top. The legs are 5.5 mm and may be 5.4
  to 6.0 mm. The underside is at z 4.4, which leaves three layers, and the unsupported edge is 7.8 mm long. Below 5.4 mm, an
  ear can hold less than 0.8 mm² of the card. Above 6.0 mm, the card has to bend too much†, and 8 mm ears failed a test
  print. The ears work because a stiff card can't drop out while two opposite corners are caught.
- **Finger notches:** 9 mm radius, in the middle of each long wall, down to z 3.2.
- **Stamp:** 19 mm across and 0.4 mm deep, in the middle of the pocket floor.
- **Seed label:** behind the front panel, at least 1.2 mm from its front face. Seen from straight above, binary dots clear
  the box top after a 4.95 mm pull, and hex and decimal after 5.8 mm.

Every base also has the stamp underneath: 14 mm across, 0.4 mm deep and mirrored, centred on (−38.25, 89.5) and turned 45°
towards the corner.

**The logo's drawing** is [papag-logo.svg](papag-logo.svg). Every drawer, base and cash cover must match it, so a new logo means a
new SVG, new numbers in `src/domain/drawer-production/stamp.ts`, six new base files and a new cash cover, all in the same change.

## A name on a gift tag

The site cuts the name into the tag's own file, in the face that prints on the bed. Nothing else on the tag may change. The depth is in
`src/domain/print-kit/engrave-tag.ts` and the other sizes in `tag-name.ts`. Each was chosen by slicing with a 0.4 mm nozzle at both tags' angles on the bed.

| Size | Value | Why |
| --- | --- | --- |
| Depth | 0.4 mm | Two layers, like the stamp |
| Letters | Dosis SemiBold, 0.05 mm wider all round | The squashed first layer narrows what is cut into it |
| Capitals | 2.8 mm to the panel's height ÷ φ² (5.9 mm) | Smaller strokes close up. The upper limit is for looks |
| Between letters | At least 0.5 mm of tag | With the font's own spacing, small letters run together |
| Between a tail and an accent on the next line | At least 0.8 mm of tag | It prints as a full wall |
| Inside the border | 1.2 mm free | |

- A hole narrower than about 0.65 mm, as in a small "a" or "e", can fill in when sliced. The letters can still be read.
- A name moves a hanging tag's balance by at most 0.03° in the names measured, so it needs no correction.
- After changing the font, its weight, the letters or any size above, slice every letter again at 2.8 mm and at both angles, 45° under
  the bow and 20° hanging. Leave out a letter that loses a stroke.

## Mazes and the reference generator

The site's own [maze algorithm](maze-algorithm.md) decides the mazes. The reference generator is a guide to geometry only, so
don't add tests that compare the site with its drawers, mazes or labels. The comparisons already in the tests stay.

Every drawer the site makes must still meet the rules on this page. The exit's column, the first pull and the difficulty are
maze rules, not geometry.

## Checking a change

**Designing a part** means making a new one, or changing the shape or size of the drawer, the box top, a base, the ribbon,
the twist pin, the disc, a gift tag, the tag strap, the cash cover or a bow. It is done only when every check below that covers the part has passed, the
slice and virtual print included. Say which checks ran, and their results. If one can't run, say so, and don't call the part
done.

Any other change needs only the project's normal [checks and tests](development.md#checks-and-tests).

The tests don't cover everything. For the rest, measure the part with a one-off script and report the result. It is still
required.

| Check | What the tests cover | What to measure yourself | Parts |
| --- | --- | --- | --- |
| One closed, sound mesh | The drawer: the *Closed mesh* fit test and `test/drawer.ears.test.ts` | Any other part | All |
| Prints without supports | Where a sparse drawer has faces looking down: `test/drawer.ears.test.ts` | Any part: the virtual print below measures bridges, ledges and slopes | All |
| Fits and moves: the route and exit are clear, every wall blocks, and there is no other way out, up or past closed | The fit tests, and `test/downloaded-box.test.ts` with the real box top and hidden-floor bases | The false paths, at 0, ¼, ½, ¾ and 1 of each step. The other bases, if they change | Drawer, box top, bases |
| The first pull shows the seed label | `test/downloaded-box.test.ts` and `test/drawer.reference.test.ts`, without the lid's 1 mm rim | The label with the rim | Drawer, box top |
| The ears hold the card, and the cash cover over a note | The card in sparse drawers and the cover in both kinds: `test/drawer.ears.test.ts` | The card in dense drawers | Drawer, cash cover |
| The parts rest in place and come apart | Sparse boxes, as drawn: `test/assembled-present.test.ts` | A dense base that changes. For a joint that changes, its clearance once printed, on the slice or a small test print | Box parts |
| Slice and virtual print | Nothing | Every limit below that applies | All |
| Each check can fail | The fit tests: `test/drawer.fit-tests.test.ts` | Every new check, one-off scripts too: show that it fails on a broken part | All |
| Only the intended region changed | Dense bases against sparse ones: `test/print-kit.assets.test.ts` | The part against its last version | All |

### Virtual print

Run `python3 tools/virtual_print.py PART.stl` in the Claude sandbox. It slices the part with PrusaSlicer and measures every
limit below that applies, taking 0.10 mm off each edge of the first layer. [How to use it](development.md#checking-how-a-part-prints).

| What to measure | Passes at |
| --- | --- |
| Clearance: the widest square that goes through the printed grooves, less the printed pin | At least 0.38 mm |
| Maze walls printed | At least 99% |
| Groove area filled in, above the first layer | Under 0.5% |
| Pin area printed, on each layer | At least 95%, with its width within 0.05 mm and its top at the right height |
| Groove roof | The first roof layer is z 1.6 to 1.8 when dense and 2.2 to 2.4 when sparse (worked out from the groove's depth), and the next one is complete: at least 99.9%, with no gap wider than 0.2 mm |
| Bridges, on any part | At most 12 mm |
| Ledges held on one side only, on any part | At most 0.7 mm |
| Slopes, on any part | None more than 45° from vertical |
| Thin details, on any part | None under 0.8 mm wide through 3 layers in a row, apart from sharp corners under 0.5 mm² |

## Working habits

- **Measure, don't assume.** Read a size back from the part file or the slice before you state it. Mark estimates as
  estimates, and say what has been test-printed.
- **Same input, same file.** The same seed and options always give a byte-identical drawer.
- **Replacing a box part** needs the owner's approval. It keeps its file name, and its hash in
  `test/fixtures/fixed-parts.sha256.json` is updated with it. So is every [picture](development.md#layout) that shows the part:
  its own for a base or bow, and the gift tags' for the box top, ribbon, disc, tag strap, a gift tag or the rosette bow. Git keeps the old version.
- **Ask first** before you change a fixed box size, mix sparse and dense, make a part harder to print or let a joint show.
