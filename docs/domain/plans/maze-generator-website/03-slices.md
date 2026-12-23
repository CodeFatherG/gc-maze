# Gift Card Slide & Seek website: delivery slices

Model: docs/domain/plans/maze-generator-website/ · Glossary: docs/domain/glossary.md · Context map: docs/domain/context-map.md
Source: the reference spec (reference generator, golden mazes, fixed parts, acceptance suite).

## Epic outcome

At the moment only someone who can run the Python reference generator can make a new hidden maze for the gift box.
When this epic is done, any Maker with a 3D printer can open a free website, turn any seed into a maze,
and get a drawer that is guaranteed to fit the box, plus its solution sheet and the fixed parts. All of it happens on their own device,
with no contact with any other site. Every slice must be live before Christmas 2026.

## GitHub issues

Epic: #1 · S1 #2 · S2 #4 · S3 #5 · S4 #6 · S5 #7 · S6 #8 · S7 #3 · S8 #9 (CodeFatherG/gc-maze)

## Dependency map

```mermaid
flowchart TD
  S1[S1 Seed → accepted maze, live site]
  S2[S2 Download a drawer that passed every fit test]
  S3[S3 Solution sheet and hidden-route map]
  S4[S4 Choose the difficulty]
  S5[S5 Hex and decimal seed labels]
  S6[S6 Shareable link and random seed]
  S7[S7 Fixed parts, bow picker and print notes]
  S8[S8 Release verified on phones, desktops and the acceptance suite]
  S1 --> S2
  S1 --> S3
  S1 --> S4
  S2 --> S5
  S4 --> S6
  S5 --> S6
  S2 --> S8
  S3 --> S8
  S4 --> S8
  S5 --> S8
  S6 --> S8
  S7 --> S8
```

Arrows point from the blocker to the slice it blocks. S2, S3, S4 and S7 can run in parallel once S1 is done (S7 needs nothing).

---

## Slice S1 (#2): Maker turns a seed into an accepted maze on the live site
**Story:** As a Maker, I want to enter a seed and get an accepted maze identical to the reference generator's, so that I know
the puzzle I give is fair, solvable and starts with the pull that reveals its number.
**Business rules made true:** BR-1, BR-2, BR-3, BR-4, BR-5, BR-6, BR-8, BR-9, BR-10, BR-20, BR-21, BR-24
**Acceptance criteria:**
- AC-1 Given any seed listed in the golden mazes, When the maze is laid out, Then its exit column, moves, push-backs, turns, dead ends, move sequence and openings all equal the golden values.
- AC-2 Given seed 11893 at Normal difficulty, When the Maker generates, Then the maze is accepted and shows 58 moves, 11 push-backs and 9 dead ends.
- AC-3 Given seed 70 at Normal with search off, When the Maker generates, Then the maze is accepted.
- AC-4 Given seed 2 at Normal with search off, When the Maker generates, Then it is rejected with "Seed 2's first move isn't a pull, so its number couldn't be seen. Turn on search or pick another seed."
- AC-5 Given seed 22 at Normal with search off, When the Maker generates, Then it is rejected because its first move isn't a pull.
- AC-6 Given a seed that is too easy with search off, When the Maker generates, Then it is rejected with a message that says it is too easy and suggests turning on search or picking another seed.
- AC-7 Given seed 2 at Normal with search on, When the Maker generates, Then seed 70 is used and the result says "Seed 2 didn't pass, so I used seed 70".
- AC-8 Given a starting seed with no acceptable seed between it and 65535, When the Maker generates with search on, Then the run ends with a plain-language error and no maze, and search does not wrap around to 0.
*(Delivered as written; AC-3 to AC-8 were later replaced by S4 (#6, decision 0004): a typed seed is used as is, and picks by difficulty wrap. AC-1 and AC-2 were replaced by #28 (decision 0005): the site has its own maze algorithm.)*
- AC-9 Given a seed below 0, above 65535 or not a whole number, When the Maker generates, Then it is refused and the seed range is explained.
- AC-10 Given a run is in progress, Then Generate can't be pressed again and progress text is shown.
- AC-11 Given the site is open, When it is used end to end, Then it makes no requests to any other site.
- AC-12 Given the site is published, Then it is reachable on its public address and costs nothing to host.
**Out of scope:** drawer download (S2), solution sheet and map (S3), difficulty choice other than Normal (S4), label styles (S5), link and random seed (S6), fixed parts (S7).
**Relationships:** None (first slice).
**Open questions:** Who owns the hosting account and the public address (H5)?

## Slice S2 (#4): Maker downloads a drawer only after it passes every fit test
**Story:** As a Maker, I want to download the drawer for my accepted maze only once it has been proven to fit and work in the box,
so that I never waste a print or give a present that can't be opened.
**Business rules made true:** BR-11 (binary label), BR-12, BR-13, BR-18, BR-22, BR-25, BR-26
**Acceptance criteria** (synced with the ticket 2026-12-21):
- AC-1 Given an accepted maze, When the drawer is made, Then progress shows "Building maze…", "Modelling drawer…", "Testing fit…", "Done"; the result shows the seed used, the stats and "Route clear · Exit clear · All 56 walls block · No sideways escape · Can't lift or over-push · First pull clear"; two downloads are offered: everything for the present in one zip (`Gift_Card_Slide_and_Seek_seed{N}.zip`, holding the drawer file) and the drawer file on its own, both named after the seed used.
- AC-2 Given any fit test fails, Then both downloads are blocked and the failed test is named; the seed, stats and label still show.
- AC-3 Given seed 11893, When the drawer is downloaded, Then the file is `3_Card_drawer_seed11893.stl`, measures 97.0 × 99.5 × 5.0 mm and its volume is within ±0.5% of 17094.1 mm³; seed 70 is within ±0.5% of 17106.2 mm³ and its geometry matches the reference generator's seed 70 drawer.
- AC-4 Given seed 11893, Then the result shows the label as engraved, `0010 1110 0111 0101`; the drawer carries 16 dots behind the front panel (big = 1, small = 0, MSB on the left), hidden when closed and visible after the first one-step pull.
- AC-5 Given a downloaded seed 70 drawer, Then it is one closed solid with no holes or broken triangles, and it slices with no errors in Bambu Studio (checked by hand before release).
- AC-6 Given a released drawer, When the Maker starts another run, Then its downloads are withdrawn until a new drawer is released; if the drawer can't be modelled on the device, a plain error shows, nothing can be downloaded, and Generate works again.
**Constraint:** under 3 s on a mid-range phone and under 1 s on a desktop; test machines vary too much to judge this, so each browser test run records five first runs to compare over time (real phones in S8).
**Out of scope:** hex and decimal labels (S5), solution sheet (S3), the 50-generation endurance check (S8), the Random button (S6).
**Relationships:** Blocked by S1 (an accepted maze is needed to make a drawer). S7 (#3) and S3 (#5) add their files to the zip.

## Slice S3 (#5): Maker gets the solution sheet and a map that hides the route
**Story:** As a Maker, I want a printable solution sheet and an on-page map that doesn't spoil the route by accident,
so that I can load and test the box without the Recipient seeing the solution.
**Business rules made true:** BR-15, BR-16, BR-18, BR-25 (the sheet joins the zip)
**Acceptance criteria** (synced with the ticket 2026-12-22):
- AC-1 Given an accepted maze, Then a map preview is shown with walls, the exit gap and the start dot, but no route.
- AC-2 Given the map preview, When the Maker chooses "Show solution", Then the route appears in red; "Hide solution" hides it again, and every new maze starts hidden.
- AC-3 Given seed 70, When the Maker downloads the solution sheet, Then the file is `Solution_sheet_seed70.png` (named after the seed used), and its text says the same things in the same places as the reference generator's sheet for seed 70, with the same map; fonts may differ.
- AC-4 Given consecutive identical moves, Then they are merged on the sheet (for example "Pull out 3 steps"); "To open" ends with "Pull the drawer all the way out", and "To close (for you)" is the opening list reversed with each direction inverted, ending with "Closed: drawer is flush with the front".
- AC-5 Given an exit two columns right of centre, Then the loading note tells the Maker to slide the drawer 2 steps right of centre before inserting it.
- AC-6 Given the sheet, When the Maker chooses Print, Then a print-friendly view shows only the sheet on one page; printing the page any other way never shows the sheet.
- AC-7 Given a released drawer, When the Maker downloads everything, Then the zip holds the sheet next to the drawer.
- AC-8 Given any fit test failed, Then the solution sheet can't be downloaded or printed and the zip stays blocked; the map still works. A new run withdraws the sheet, like the drawer.
- AC-9 Given a route too long for the page, Then the sheet grows taller so every step fits.
**Out of scope:** 3D viewer.
**Relationships:** Blocked by S1 (needs an accepted maze). AC-8 relies on S2's fit tests.

## Slice S4 (#6): Maker chooses how hard the maze is
**Story:** As a Maker, I want to pick Easy, Normal or Hard, or my own minimums, and get a random maze that fits, or type a seed and get exactly that maze, so that the puzzle suits the Recipient.
**Business rules made true:** BR-7, BR-8, BR-9, BR-19 (decision 0004; BR-10 withdrawn)
**Acceptance criteria:** on the branch (`factory/6-maze-difficulty`): presets and Custom, each side clearing the other, the Easy floor refused under the field, a random start that wraps, no seed fits, a typed seed used as is, the first pull optional, the seed note, and an Easy drawer read back at Easy's thresholds.
**Out of scope:** the shared link (S6, which now carries the seed used).
**Relationships:** Blocked by S1. AC-7 needs S2 (a downloadable drawer).

## Every seed makes a maze (#28)
**Story:** As a Maker, I want every seed to give a maze that starts with a pull, so that no seed is refused and the seed number always shows.
**Business rules made true:** BR-2, BR-8, BR-9 (decision 0005)
**Relationships:** Builds on S4. Lands before the shared link (S6), since it changes the maze every seed makes.

## Maker gets a maze close to the difficulty they chose (#29)
**Story:** As a Maker, I want a maze close to the numbers I chose, or at least those numbers when I say so, so that the puzzle suits the Recipient.
**Business rules made true:** BR-7, BR-8, BR-9, BR-19 (decision 0006)
**Relationships:** Builds on S4 and #28.

## Harder mazes have more corners, and a straight slide counts as one move (#75)
**Story:** As a Maker, I want a harder maze to have more corners and more places to go wrong, so that Hard really is harder to solve.
**Business rules made true:** BR-2, BR-5, BR-6, BR-7, BR-8, BR-9, BR-19 (decision 0008)
**Relationships:** Builds on #28 and #29.

## Slice S5 (#7): Maker chooses how the seed is engraved
**Story:** As a Maker, I want the seed engraved as binary dots, hex or decimal, so that the clue suits the Recipient.
**Business rules made true:** BR-11
**Acceptance criteria:**
- AC-1 Given no choice, Then binary dots are selected.
- AC-2 Given Hex and seed 11893, Then the label reads `2E75h`. B and D are shown as lower-case b and d.
- AC-3 Given Decimal and seed 11893, Then the label reads `11893` in seven-segment digits.
- AC-4 Given any style, Then the label is hidden when the drawer is closed and visible after the first pull. Hex and decimal are at least 1.2 mm behind the panel front.
- AC-5 Given a hex or decimal drawer for seeds 70 and 11893, When it is checked by the acceptance suite, Then the label decodes to the seed and every test passes.
- AC-6 Given any style, Then the result and the solution sheet show the label as engraved, and explain big and small dots only for binary.
- AC-7 Given a chosen style, Then it stays chosen until the Maker changes it and applies from the next Generate; a maze already shown is re-engraved in it (#35).
**Out of scope:** label styles other than these three.
**Relationships:** Blocked by S2 (the drawer and its binary label).

## Slice S6 (#8): Maker shares a link that rebuilds the same maze
**Story:** As a Maker, I want a link that rebuilds exactly the maze I made, so that I can reprint it later or send it to someone with a printer.
**Business rules made true:** BR-17, BR-1
**Acceptance criteria:**
- AC-1 Given a maze was made, from a typed seed or by difficulty, Then the page address holds its seed used and label style, until another maze is made.
- AC-2 Given a link, When it is opened, Then its seed and label style are filled in and nothing is generated until Generate.
- AC-3 Given the same link opened twice, Then the stats, drawer and solution sheet are identical.
- AC-4 Given a link with a good seed, Then it is accepted whatever else it holds; an unknown label style becomes binary dots.
- AC-5 Given a link with a bad seed, Then the page says so and opens with its defaults.
- AC-6 Given several mazes made, Then Back doesn't step through them.
**Out of scope:** saving mazes on a server; a button to copy or share the link (#37).
**Relationships:** Blocked by S4 (difficulty choice) and S5 (label style choice).

## Slice S7 (#3): Maker downloads the fixed parts, picks a bow and reads the print notes
**Story:** As a Maker, I want the box, ribbons and my chosen bow with clear print and assembly notes, so that I can build the whole present.
**Business rules made true:** BR-14, BR-23
**Acceptance criteria:**
- AC-1 Given the page, Then the box top, box base, ribbon and twist pin can each be downloaded, with what each part is.
- AC-2 Given each of those parts, Then the notes say to print one, and the box goes together without glue (decision 0007).
- AC-3 Given the bow picker, Then ten bow options are shown, each with a thumbnail: Rosette, Classic, Pom-pom, Flat, Curling ribbon, Star, Big floppy, Twisted loops, Snowflake, Holly.
- AC-4 Given the Maker chooses holly, Then both files are offered: the leaves (green) and the berry cap (red).
- AC-5 Given any bow, Then the notes give one brim rule for every part: automatic, and none on the drawer.
- AC-6 Given the print notes, Then they state: a 180 mm bed or bigger, 0.4 mm nozzle, PLA, no supports, no AMS, print each part in the orientation it loads in; the colours per part; the order the parts snap together in; and that a new maze in the same box comes from another seed, printing only its drawer.
- AC-7 Given any fixed part downloaded, Then it is identical to the supplied fixed part.
**Out of scope:** changing box dimensions.
**Relationships:** None.

## Maker downloads the whole gift box in one place at the end (#13)
**Story:** As a Maker, I want to download everything for my gift box in one place at the end, after I've picked my bow, so that I leave with every file I need in one go.
**Business rules made true:** BR-25 (the box parts and chosen bow join the zip), BR-26
**Acceptance criteria:**
- AC-1 Given a maze that passed every fit test, Then "Download everything" sits in step 4, under the bow picker, and nowhere else.
- AC-2 Given a chosen bow, Then the zip holds exactly the drawer, the solution sheet, the five box parts and that bow's files.
- AC-3 Given a maze that passed, Then step 4 lists what the download holds.
- AC-4 Given another bow is picked, Then the list and the next download follow it, without a new Generate.
- AC-5 Given a maze that passed, Then the drawer and the sheet can still be downloaded on their own in step 2.
- AC-6 Given no drawer has passed, Then the button can't be used and step 4 says why.
- AC-7 Given a box or bow file that doesn't load, Then nothing is saved and the Maker is asked to try again.
- AC-8 Given the zip is still being put together, Then another run drops it, and another bow doesn't change it.
**Out of scope:** the print notes in the download (#40).
**Relationships:** Builds on S2, S3 and S7.

## Slice S8 (#9): Release verified on phones, desktops and the acceptance suite
**Story:** As a Maker, I want the site to work reliably on my phone or computer, with drawers that pass the independent acceptance checks,
so that I can trust it for a real present.
**Business rules made true:** BR-12, BR-19, BR-20, BR-22 (verification across the whole product)
**Acceptance criteria:**
- AC-1 Given several downloaded drawers (binary, hex and decimal; Easy, Normal and Hard), When the acceptance suite checks them at each drawer's chosen difficulty, Then every test passes.
- AC-2 Given 50 generations in a row in one visit, Then the page doesn't slow down or keep growing in memory.
- AC-3 Given current Chrome, Safari (including iOS) and Firefox on desktop and mobile, When the Maker generates and downloads, Then the drawer and sheet download and open correctly.
- AC-4 Given a full session, Then no request goes to any other site.
- AC-5 Given the published site, Then it needs no server-side work and stays on a free hosting plan.
- AC-6 Given a real mid-range phone, When the Maker generates a maze for the first time after opening the page, Then it is done in under 3 seconds.
**Out of scope:** new features.
**Relationships:** Blocked by S2, S3, S4, S5, S6, S7.
