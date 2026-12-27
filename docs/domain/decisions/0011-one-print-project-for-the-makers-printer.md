# 0011. One print project for the Maker's printer
Date: 2026-12-27 · Status: accepted (adds BR-34 to BR-38, changes BR-18 and BR-25, amends 0007)
## Context
The Maker had to load up to seven files, arrange them on plates and type the settings in from the notes. One missed setting spoils a print.
## Decision
The Maker can pick a printer, and the full download then holds one 3MF project for it, made in the browser: every part laid out by colour, with the settings made. Without a printer, nothing changes.
Bambu Lab printers get a project for Bambu Studio. Ten other well-known brands get one for OrcaSlicer, which reads the same kind of file. The project names the slicer's own presets and changes only the infill, the wall type, avoid crossing walls, the brim and the skirt. Layers, walls, speeds, temperatures and the rest are the slicer's.
No part needs a brim: the test prints were made without one. The project turns the brim and the skirt off, as some of OrcaSlicer's presets add them and they can reach past the edge of the bed. The parts fit a 120 mm bed, so the notes no longer ask for 180 mm. Avoid crossing walls is on, in the project and in the notes: the nozzle then goes round the walls instead of over them, which leaves fewer strings and marks.
## Consequences
There is no published standard for a slicer's project, so a later version of either slicer could read it differently or rename a preset. The file is marked as version 2.0.0, and as OrcaSlicer 2.3.2 for that slicer, so that newer versions should open it without a warning.
Tests read each project back and measure every part, but no slicer runs in them. Opening one in a slicer is checked by hand.
Printers with two or changeable nozzles are left for later.
## Alternatives considered
One project for all printers (a slicer opens it only for the printer it names). Ready-made projects on the site (one for each printer, base, bow and colour, and the drawer still missing). Ready-to-print G-code (it depends on the printer and filament in ways the site can't check).
