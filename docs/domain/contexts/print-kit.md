# Print Kit

Holds everything that doesn't change from one maze to the next: the box top, the bases, the ribbon, the twist pin, the
disc, the gift tags, the ten bows, the extras, the print and assembly notes, and the licence. It also holds the colours to print them in, the occasions
that suggest them, and the printers they can be laid out for.

The rules are under [Box parts](../business-rules.md#box-parts).

## Good to know

- A base takes only sparse or only dense drawers, because the pin in its floor fits only the grooves of that kind. All other
  parts suit both.
- For each kind there are three bases. The hidden floor shows none of the maze, the small window shows the pin and about a
  quarter of it, and the open floor shows all of it. All have the PapaG logo engraved underneath.
- Each part knows where it goes in the finished box (`Place`) and how it comes off (`WayOff`), for the 3D view of the
  present. Both were measured from the part files, and `test/assembled-present.test.ts` checks that no part floats or goes
  through another.
- The twist pin leaves 1.2 mm between the ribbon and the bow, and the disc, the gift tag or the tag strap fills it. Boxes printed with
  the older pin, 14 mm long, have no such room, so they take none of them. The bows fit both.
- Each choice of tag (`Tag`) holds the parts it adds: "No tag" holds the disc, and the hanging tag holds its strap and the tag. So
  whatever lists the box parts follows the choice.
- A gift tag with a name (`withName`) takes the place of the blank one, with a file name of its own and the bytes of its file. Until the
  name is engraved it has none, and whatever needs them throws, so the site is never asked for a file it doesn't have.
- The letters on a gift tag are Dosis SemiBold, kept as outlines in `tag-letters.ts`, which `tools/make_tag_letters.py` makes. The sizes and
  gaps in `tag-name.ts` come from slicing them: see [the CAD rules](../../cad-rules.md#a-name-on-a-gift-tag) before changing any.
- Extras (`EXTRAS`) are parts the present works without. The cash cover is the only one. It lies in the drawer, so it comes off with
  the drawer in the 3D view, and picking it changes the last step of the print notes to loading a banknote.
- The page and the text file in the download show the same print notes.
- A part doesn't have a fixed colour. It says which of the present's two colours it takes, except holly and the snowflake,
  which only look right in their own, and the gift tags, which are white so that a pen shows up on them. An engraved one is white too.
- The pictures of the bases, bows and tags hold no colours either, only how light each spot is. The page colours them. Holly and the
  snowflake are drawn in their own colours.
- The print settings are kept once, in `print-settings.ts`. The print notes are written from them, and the print project asks for
  them.
- Brim ears hold the outer corners of the box top, the box base and the drawer down on the bed. Their places are listed in
  `brim-ears.ts`, from the middle of each part. If the outside of one of those parts changes, place its ears again.
- The printers come from the profiles that Bambu Studio 2.9.2 and OrcaSlicer 2.5.4 are published with. A slicer looks a preset up by
  its exact name, so if a later version renames one, change it in `printer-list.ts`. Printers with two or changeable nozzles aren't
  listed yet ([#118](https://github.com/CodeFatherG/gc-maze/issues/118)).
- Parts are laid out by their outline seen from above, brim ears included, on a 2 mm grid. The biggest goes first, each in the first place it fits.
  That isn't always the tightest layout there is.
- `fillHollows` lets a part lie in another's hollow, which can save a plate. It is on for Bambu Studio and off for OrcaSlicer, which
  warns about such parts though they don't touch ([its issue 18156](https://github.com/OrcaSlicer/OrcaSlicer/issues/18156)). If
  that is fixed, turn it on in `printers.ts`.

## In the code

`src/domain/print-kit/` uses no other context. The part files are in `site/fixed_parts/`. Engraving needs the geometry kernel, which
`src/infrastructure/print-kit/` loads, so `src/application/print-kit/` does it, and only the gift tag worker runs that.

| File | What it does |
| --- | --- |
| `print-kit.ts` | The box parts, the bases, the bows, the gift tags and the extras, and how the drawer prints |
| `tag-name.ts` | Where each letter of a name goes on a gift tag, or why the name is refused |
| `tag-letters.ts` | The letters, generated |
| `engrave-tag.ts` | Cuts the name into the tag, and draws its face |
| `colours.ts` | The named colours, a colour the Maker picked, and which colour goes with a favourite |
| `occasions.ts` | The occasions, and what the Maker has chosen |
| `print-notes.ts` | The print notes, and the text file made from them |
| `print-settings.ts` | How every part prints |
| `brim-ears.ts` | Where the brim ears go |
| `printers.ts`, `printer-list.ts` | The printers, and how the Maker finds theirs |
| `plates.ts` | Lays parts out on plates |
| `plate-names.ts` | Names a plate after the parts on it |
| `licence.ts` | The licence, the credit and the licence file |
