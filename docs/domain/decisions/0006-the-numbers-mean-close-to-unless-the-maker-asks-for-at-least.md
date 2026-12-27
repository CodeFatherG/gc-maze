# 0006. The numbers mean "close to", unless the Maker asks for "at least"
Date: 2026-12-22 · Status: accepted (changes BR-7, BR-8, BR-9 and BR-19; amends 0001, 0004 and 0005); the numbers, the range and the suggestion changed by 0008; superseded by 0010
## Context
The moves and push-backs were minimums, so an Easy pick could give the hardest maze there is. That doesn't suit a child, but some Makers do want a maze as hard as possible.
## Decision
The Maker says what the numbers mean. *Close to*, the default, gives a maze within 2 moves and 1 push-back of them. *At least* gives those numbers or more. The choice is a setting of its own: it works with Easy, Normal, Hard and the Maker's own numbers, and only the Maker changes it.
Before a maze is made, the page shows the fewest and most moves and push-backs it can have. A request no maze fits is refused on the page, without a run. The suggestion keeps the moves asked for (74 at most) and gives the closest push-backs a maze can have.
## Consequences
An Easy pick is easy. Close to can ask for something no maze has, such as 30 moves and 12 push-backs, so refusals are more common than they were and need a useful suggestion. The page can't count routes, so it keeps its own list of the 763 sizes, which the tests compare with every seed. What "close to" means to a Maker is kept apart from how the algorithm shares out seeds, so changing it never changes a seed's maze.
## Alternatives considered
Always use close to for the presets (the Maker wanted both meanings with any numbers). Suggest more moves instead of fewer push-backs (gives a longer maze than asked for). Ask the maze worker for the range (it may not be ready yet).
