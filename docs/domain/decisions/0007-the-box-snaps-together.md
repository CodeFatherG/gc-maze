# 0007. The box snaps together
Date: 2026-12-23 · Status: accepted, amended 2026-12-23, 2026-12-27 and 2026-12-28 (changes BR-23 and BR-25)
## Context
The glued box needed a top, three kinds of ribbon strip and a bow stuck in place, and a bow could never be changed. A snap-fit box has been printed and works.
## Decision
The site offers only the snap-fit box: a top that clicks onto the base, a one-piece ribbon, a twist pin and ten bows that push onto the pin. The print notes give the settings that box was tested with, with one brim rule for every part.
The fit tests keep their own model of the box. It differs from the printed box only in the joints and ribbon grooves, which no drawer reaches, and a test compares the two.
## Consequences
Drawers and mazes don't change, so a new drawer fits either box. The glued parts can no longer be downloaded. Beside the drawer there is 0.1 mm to spare at the four joints when it is slid fully to one side, and 0.4 mm elsewhere.
## Alternatives considered
Offer both boxes (twice the parts and notes, for a box that is harder to build). Model the new joints in the fit tests (no result would change).
## Amendment (2026-12-23)
The fit tests' model of the box still had the glued box's pegs and ribbon grooves. They are gone: the model is now two plain halves, with no joints or grooves at all. No drawer or fit-test result changed.
## Amendment (2026-12-27)
No part needs a brim, so the brim rule is gone (0011).
## Amendment (2026-12-28)
The twist pin is 1.2 mm taller, which leaves room for a name tag under the bow. A disc of that thickness fills the room, or the bow would rest on the pin's tip and could rock. So every box now has five parts beside the drawer and the bow. One pin for boxes with and without a tag means a tag can be added, swapped or taken off later without touching the ribbon.
Bows didn't change, so they still fit a box with the shorter pin, but such a box takes no disc. The print notes say so.
A Maker can now pick a blank gift tag, which takes the place of the disc. The two are one choice, as both fill the same room and a box never needs both. The tag is always white: a pen has to show up on it, whatever colours the present has.
A second tag hangs down the side of the box from a strap in the ribbon colour. The strap fills the same room, so it needs no new pin or ribbon, and it lies straight along the ribbon: angled a little away from it, it looked like a mistake. The tag balances at a slant of 20°, picked from renders of several angles.
