# Decisions

Why the product is the way it is. Each page is a record of its day and isn't rewritten when things change. A later decision
changes it instead, so check the status here first.

| | Decision | Still holds? |
| --- | --- | --- |
| [0001](0001-drawers-meet-the-chosen-difficulty.md) | A drawer is judged at the difficulty the Maker chose | Yes, by level instead of number of moves (0010) |
| [0002](0002-search-stops-at-the-last-seed.md) | The search stops at seed 65535 | No, replaced by 0004 |
| [0003](0003-maze-and-drawer-are-separate-core-contexts.md) | Maze Design and Drawer Production are separate | Yes, but the mazes no longer follow the reference generator (0005) |
| [0004](0004-picking-by-difficulty-starts-at-a-random-seed-and-wraps.md) | A pick starts at a random seed and wraps | Yes, by level (0010) |
| [0005](0005-the-site-has-its-own-maze-algorithm.md) | The site makes its own mazes, and every seed makes one | Yes, with a new algorithm (0010) |
| [0006](0006-the-numbers-mean-close-to-unless-the-maker-asks-for-at-least.md) | The numbers mean "close to" or "at least" | No, replaced by 0010 |
| [0007](0007-the-box-snaps-together.md) | The box snaps together without glue | Yes, without a brim (0011) apart from ears on three parts (0012) |
| [0008](0008-a-move-is-one-slide.md) | A move is one slide, however far | Yes, but the Maker no longer sets the number of moves (0010) |
| [0009](0009-a-maze-is-sparse-or-dense.md) | A maze is sparse or dense | Yes, with levels that are equally hard in both (0010) |
| [0010](0010-difficulty-is-how-hard-a-maze-is-to-solve-blind.md) | Difficulty is how hard a maze is to solve blind | Yes |
| [0011](0011-one-print-project-for-the-makers-printer.md) | The Maker's printer gets one print project | Yes, with brim ears on three parts (0012) |
| [0012](0012-brim-ears-on-the-corners-that-could-lift.md) | Brim ears on the corners that could lift | Yes |
| [0013](0013-the-site-engraves-names-on-gift-tags.md) | The site engraves names on gift tags | Yes |
