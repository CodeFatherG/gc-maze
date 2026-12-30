# 0012. Brim ears on the corners that could lift
Date: 2026-12-29 · Status: accepted (changes BR-36 to BR-38, amends 0011)
## Context
The box top, box base and drawer are the largest parts, so their outer corners are the likeliest to lift off the bed. The test prints were made without a brim, but not every printer and room will do as well. A Maker could add brim ears in the slicer, but would have to know to, and where.
## Decision
In the print project, those three parts open with brim ears, discs 10 mm across, on their outer corners: four on the top, four on the base and six on the drawer. None is over a hole, a groove or the maze's way out. All other parts still print without a brim.
They are the slicer's own painted ears and not part of the shape, so the part files stay the same and the Maker can move or delete the ears. The places are kept as a list, as the outside of these parts is the same for every base and every maze.
An ear counts as part of its part when the plates are laid out. In green and red, 58 of the 69 different beds take as many plates as before, ten take one more and one takes two more.
The separate files have no ears. The print notes say how to add them if a corner lifts.
## Consequences
Bambu Studio and OrcaSlicer save painted ears under different names, and leave out ears they can't read without a warning. The file uses the older version of the ears list, which both read. After a new version of either, slice a project and look for the ears.
If the outside of one of the three parts changes, its ears must be placed again.
## Alternatives considered
A brim all round (more to trim, and it would go into the grooves). Discs as part of the shape (the Maker couldn't delete them). OrcaSlicer's automatic ears (it picks its own places). Ears closer to other parts, to save plates (it helps only two beds).
