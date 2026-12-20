# 0003. Maze Design and Drawer Production are separate core contexts
Date: 2026-12-20 · Status: accepted
## Context
The puzzle (positions, routes, difficulty) and the physical guarantee (grooves, walls, pins, fit) use different language and change for different reasons.
## Decision
Two core contexts. Maze Design supplies the accepted maze, and Drawer Production turns it into a released drawer.
## Consequences
Label styles and fit tests can change without touching the maze rules, and the reverse. Both conform to the reference generator.
## Alternatives considered
One "Maze Drawer" core context.
