// Maker Session: what the Maker asked for in step 1, turned into a run or into a refusal shown at once without one.
import { parseSeed, type Level, type MazeKind, type MazeRequest, type RunAction } from '../../domain/maker-session/index.ts';

/** What the Maker asked for in step 1: a typed seed or a pick by level, of one kind of maze, or nothing at all. */
export type MazeChoice =
  | { by: 'seed'; seedText: string; mazeKind: MazeKind }
  | { by: 'level'; level: Level; mazeKind: MazeKind }
  | { by: 'nothing' };

/** A run to start, or the action that refuses the request. */
export type ChosenRun = { kind: 'run'; request: MazeRequest } | { kind: 'refused'; action: RunAction };

/** randomStart gives the seed a pick by level starts from; it is asked for only when one is needed. */
export function chooseRun(choice: MazeChoice, randomStart: () => number): ChosenRun {
  switch (choice.by) {
    case 'nothing':
      return { kind: 'refused', action: { type: 'nothing-chosen' } };
    case 'level':
      return { kind: 'run', request: { by: 'level', start: randomStart(), level: choice.level, mazeKind: choice.mazeKind } };
    case 'seed': {
      const seed = parseSeed(choice.seedText);
      if (seed === null) return { kind: 'refused', action: { type: 'invalid', seedEntered: choice.seedText } };
      return { kind: 'run', request: { by: 'seed', seed, mazeKind: choice.mazeKind } };
    }
  }
}
