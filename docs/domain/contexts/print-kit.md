# Print Kit

Holds everything that doesn't change from one maze to the next: the box top, the bases, the ribbon, the twist pin, the ten
bows, the print and assembly notes, and the licence. It also holds the colours to print them in and the occasions that suggest them.

The rules are under [Box parts](../business-rules.md#box-parts).

## Good to know

- A base takes only sparse or only dense drawers, because the pin in its floor fits only the grooves of that kind. All other
  parts suit both.
- For each kind there are three bases. The hidden floor shows none of the maze, the small window shows the pin and about a
  quarter of it, and the open floor shows all of it. All have the PapaG logo engraved underneath.
- Each part knows where it goes in the finished box (`Place`) and how it comes off (`WayOff`), for the 3D view of the
  present. Both were measured from the part files, and `test/assembled-present.test.ts` checks that no part floats or goes
  through another.
- The page and the text file in the download show the same print notes.
- A part doesn't have a fixed colour. It says which of the present's two colours it takes, except holly and the snowflake,
  which only look right in their own.
- The pictures of the bases and bows hold no colours either, only how light each spot is. The page colours them. Holly and the
  snowflake are drawn in their own colours.

## In the code

`src/domain/print-kit/` uses no other context. The part files are in `site/fixed_parts/`.

| File | What it does |
| --- | --- |
| `print-kit.ts` | The box parts, the bases and the bows |
| `colours.ts` | The named colours, a colour of the Maker's own, and which colour goes with a favourite |
| `occasions.ts` | The occasions, and what the Maker has chosen |
| `print-notes.ts` | The print notes, and the text file made from them |
| `licence.ts` | The licence, the credit and the licence file |
