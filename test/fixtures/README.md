# Recorded test data

| File | Where it comes from |
| --- | --- |
| `seed-mazes.json` | The maze algorithm's published examples for each kind of maze, and the fingerprints of every seed's maze and of every 32nd seed's. `docs/maze-algorithm.md` explains them. Worked out once from the lists of all mazes published with the algorithm, not from the site's code. `exitCol` and `route` are as the drawer moves (column 0 = left); the fingerprints are of lines that follow the pin's path, whose columns run the other way (`test/support/fingerprint.ts`). They change only when the algorithm does |
| `golden-mazes.json` | Mazes the reference generator makes, for the solution sheet's rules. The site's own seeds make different mazes |
| `reference/`, `solution/` | Drawers, mazes and sheets from the reference generator; each folder has its own README |
| `fixed-parts.sha256.json` | Fingerprints of the supplied fixed parts and bows |
| `logo-outline.json` | The PapaG logo's outline as supplied, 25 mm wide: closed rings in mm, centred on (0, 0), y up |
| `security-headers.json` | The loosest security headers the site may send, taken from `site/_headers` |
