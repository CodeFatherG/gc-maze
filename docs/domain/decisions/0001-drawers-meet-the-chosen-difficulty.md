# 0001. A drawer is acceptable at the difficulty the Maker chose
Date: 2026-12-20 · Status: accepted
## Context
The site offers Easy (30 moves, 0 push-backs), but the acceptance suite by default demands at least 45 moves and 5 push-backs.
## Decision
A drawer must meet the difficulty the Maker chose, never less than Easy. Acceptance runs check Easy drawers against Easy's thresholds (BR-19).
Advanced values can't go below Easy, and there is no upper limit (BR-7).
## Consequences
Easy stays available. Acceptance must be run with each drawer's own difficulty. Very high Advanced demands can end in Search Exhausted.
## Alternatives considered
Drop Easy. Keep the spec as written and only accept-test Normal and Hard.
