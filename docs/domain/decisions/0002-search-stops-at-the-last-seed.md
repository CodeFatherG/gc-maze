# 0002. Search stops at seed 65535 and does not wrap around
Date: 2026-12-20 · Status: superseded by 0004 (2026-12-22)
## Context
Search tries seed, seed+1, … A high starting seed could run out even though acceptable seeds exist lower down.
## Decision
Keep the reference behaviour: stop with an error at 65535 (BR-9).
## Consequences
Matches the reference generator exactly. A Maker starting near the top may see Search Exhausted and must pick a lower seed.
## Alternatives considered
Wrap around to 0 and continue up to the starting seed.
