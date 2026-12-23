# Recorded test data

| File | Where it comes from |
| --- | --- |
| `seed-mazes.json` | The maze algorithm's published examples: six seeds with their moves, push-backs, exit column and route, and the fingerprint of every seed's maze. `docs/maze-algorithm.md` explains both. They change only when the algorithm does |
| `golden-mazes.json` | Mazes the reference generator makes, for the solution sheet's rules. The site's own seeds make different mazes |
| `reference/`, `solution/` | Drawers, mazes and sheets from the reference generator; each folder has its own README |
| `fixed-parts.sha256.json` | Fingerprints of the supplied fixed parts and bows |
| `logo-outline.json` | The PapaG logo's outline as supplied, 25 mm wide: closed rings in mm, centred on (0, 0), y up |
| `security-headers.json` | The loosest security headers the site may send, taken from `site/_headers` |
