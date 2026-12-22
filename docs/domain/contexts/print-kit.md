# Print Kit

**Purpose:** Provides everything that never changes between mazes (box top, base, ribbons and the ten bow options) with the print and assembly notes, so a Maker can build the whole present.

## Strategic classification
- Domain: generic
- Business model: engagement
- Evolution: commodity (static files and notes)

## Domain roles
Gateway (catalogue of fixed parts).

## Inbound / outbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker | Choose Bow · Download Fixed Part | command |
| Maker Session | Fixed parts, bow options, print notes | query |

## Ubiquitous language
| Term | Meaning in this context |
|---|---|
| Fixed part | Box top, box base, ribbon cross, side ribbon (print 3), short front ribbon |
| Bow option | One of ten bows (A rosette … J holly). Print only one |
| Print notes | Printer, material, colours, orientation, brim needs, the test-fit-before-gluing order |

## Business decisions (rules owned here)
BR-14, BR-23

## In the code
`src/domain/print-kit/` (public face `index.ts`, the Open Host): `print-kit.ts` has the box parts (`FixedPart`) and the
bow catalogue (`Bow`, `BowFile`); the fixed parts are served from `site/fixed_parts/`. `print-notes.ts` has the print
notes (`PRINT_NOTES`), shown on the page, and `printNotesText`, the same notes with the parts to print for the chosen
bow, as the text file in the full download. It uses no other context.

