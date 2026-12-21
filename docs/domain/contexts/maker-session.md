# Maker Session

**Purpose:** Lets the Maker ask for a maze, see progress, understand any rejection in plain words, share or reopen a request through a link, and leave with correctly named files.

## Strategic classification
- Domain: supporting
- Business model: engagement
- Evolution: product (standard interaction patterns)

## Domain roles
Gateway (between the Maker and the core).

## Inbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maker | Compose Request · Pick Random Seed · Generate · Open Link · Download | command |
| Maze Design | Maze Accepted · Seed Skipped · Seed Rejected · Search Exhausted | event |
| Drawer Production | Drawer Modelled · Drawer Released · Fit Test Failed | event |
| Solution Guide | Solution Sheet Ready | event |
| Print Kit | Fixed parts, bows, print notes | query |

## Outbound communication
| Collaborator | Message | Type |
|---|---|---|
| Maze Design | Request Maze | command |

## Ubiquitous language
| Term | Meaning in this context |
|---|---|
| Maze request | Seed, difficulty (preset or Advanced), search on/off, label style |
| Seed entered / Seed used | What the Maker typed vs the seed that passed (may differ with search) |
| Shared link | A link that restores a maze request without generating |
| Run | One press of Generate through to release or failure. Only one run at a time |

## Business decisions (rules owned here)
BR-10, BR-17, BR-18, BR-24, BR-25, BR-26

## Verification metrics
- A link reopens the same request. The same request gives the same maze.
- Every rejection and failure message says what happened and what to do next.
