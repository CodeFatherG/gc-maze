# Print Kit

**Purpose:** Provides everything that never changes between mazes of a kind (box top, three bases to choose from for each kind, ribbon, twist pin and the ten bow options) with the print and assembly notes and the licence, so a Maker can build the whole present.

## Strategic classification
- Domain: generic
- Business model: engagement
- Evolution: commodity (static files and notes)

## Domain roles
Gateway (catalogue of fixed parts).

## Inbound / outbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker | Choose Base · Choose Bow · Download Fixed Part | command |
| Maker Session | Fixed parts, base options, bow options, print notes, licence | query |

## Ubiquitous language
| Term | Meaning in this context |
|---|---|
| Fixed part | Box top, box base, ribbon, twist pin: one of each. They push together without glue (decision 0007) |
| Box kind | Which drawers a base takes, sparse or dense. The pin in its floor fits only the grooves of its own kind. All other parts are the same for both |
| Base option | One of three bases for each kind: hidden floor (shows none of the maze), small window (the pin and about a quarter), open floor (all of it). They differ only in the floor window, and all have the PapaG logo engraved underneath. Print only one |
| Bow option | One of ten bows (Rosette … Holly), known by name. Print only one; every bow pushes onto the twist pin, so bows can be swapped |
| Place | Where a part goes in the finished box: how far to tip it from the way it prints, and where to move it. Measured from the part files, and checked against them, so no part floats or runs into another |
| Way off | How a part comes off the finished box: when, how far, and whether it turns first. Parts come off one at a time, in the reverse of the assembly order; the base stays. Checked against the part files, so no part goes through another on the way |
| Print notes | Printer, tested print settings, material, colours, how each part lies on the bed, the assembly order |
| Licence | What anyone may do with the downloaded files, and who to credit: CC BY-NC-SA 4.0, PapaG (CodeFatherG). It doesn't cover the site's source code |

## Business decisions (rules owned here)
BR-14, BR-23, BR-27, BR-29

## In the code
`src/domain/print-kit/` (public face `index.ts`, the Open Host): `print-kit.ts` has the box parts for a chosen base
(`boxParts`), the base catalogue (`Base`, `basesFor` a kind) and the bow catalogue (`Bow`, `BowFile`), each part with its print colour, its
`Place` and its `WayOff` (`movedOff` gives where it is on the way); the fixed parts are served from
`site/fixed_parts/`. `print-notes.ts` has the print notes (`PRINT_NOTES`), shown on the page, and `printNotesText`,
the same notes with the parts to print for the chosen base and bow, as the text file in the full download. `licence.ts` has the
licence and credit (`LICENCE`), the licence file's text and the line for the solution sheet. It uses no other context.
