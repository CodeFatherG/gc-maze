# Solution Guide

Gives the Maker, and only the Maker, what they need to load, close and test the box: a solution sheet to print, and a map
on the page that hides the route until asked.

The rules are under [Solution](../business-rules.md#solution).

## What the sheet says

- The map with the route, the difficulty, the stats and the seed label as engraved.
- **How to load it:** the card's front end goes under the front ears, then its back end is pressed down until it clicks.
  The drawer is then slid sideways to line up with the exit before it goes in.
  For cash, it says how to fold the banknote and lay the cash cover over it, with a small drawing.
- **To open** and **To close:** closing is opening reversed, with each direction swapped. A step is 6 mm, or 4 mm in a dense
  maze. Right and left are as seen from the front.
- The licence, on a line at the foot.

A maze with more than 48 moves gets each list in two columns, so the sheet still prints on one page.

Each run makes the sheet twice, for a card and for cash, and the page offers the one that matches the extras picked. Everything else
on the two is the same, and so is the file name.

The wording, positions and map of the sheet for a card follow the reference generator's sheet, and the tests compare them.

## In the code

| File | What it does |
| --- | --- |
| `src/domain/solution-guide/solution.ts` | The step lists, the loading note and the map's walls |
| `src/domain/solution-guide/sheet.ts` | The sheet as a list of things to draw, and its file name |
| `src/application/solution-guide/` | Makes the sheet (`makeSolutionSheet`) |
| `src/infrastructure/solution-guide/paint.ts` | Paints it as a PNG |
