# 0004. Picking by difficulty starts at a random seed and wraps
Date: 2026-12-22 · Status: accepted (supersedes 0002); the first pull and the limits changed by 0005, and difficulty by 0010
## Context
The Maker now asks for a maze by difficulty, or types a seed. Searching upward from a typed seed and stopping at 65535 (0002) made a high seed run out though fitting seeds existed lower down, and told the Maker to pick a lower seed they never chose.
## Decision
A pick by difficulty starts at a random seed and tries each seed once, wrapping from 65535 to 0, until one meets the difficulty (and has a first pull, if asked). A demand beyond the most any seed reaches (64 moves, 13 push-backs) is answered at once. A typed seed is used as is: no search, no check.
## Consequences
A pick only ends without a maze when no seed at all meets the demand. Two picks with the same difficulty usually give different mazes, so the page asks the Maker to note the seed used. The search option and its "too easy" rejection are gone.
## Alternatives considered
Pick at random among all fitting seeds (fair, but the Maker chose searching from a random start). Keep 0002 and add wrapping only for picks.
## Amendment (2026-12-22, decision 0006)
A pick takes the first seed whose maze fits the difficulty, which may mean close to its numbers. A request no maze fits is refused on the page, before a pick starts.
