# 0001. A drawer is acceptable at the difficulty the Maker chose
Date: 2026-12-20 · Status: accepted, amended 2026-12-22
## Context
The site offers Easy (30 moves, 0 push-backs), but the acceptance suite by default demands at least 45 moves and 5 push-backs.
## Decision
A drawer must meet the difficulty the Maker chose, never less than Easy. Acceptance runs check Easy drawers against Easy's thresholds (BR-19).
Advanced values can't go below Easy, and there is no upper limit (BR-7).
## Consequences
Easy stays available. Acceptance must be run with each drawer's own difficulty. Very high demands can end with no seed fitting.
## Alternatives considered
Drop Easy. Keep the spec as written and only accept-test Normal and Hard.
## Amendment (2026-12-22)
A typed seed is used as is, with no difficulty or first-pull check: its drawer is judged at its own stats. A pick by difficulty may also leave out the first pull when the Maker unticks it; the drawer then skips First pull clear, and the seed number shows later. Every other fit test still applies.
