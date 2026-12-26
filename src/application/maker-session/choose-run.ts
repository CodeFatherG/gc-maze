// Maker Session: what the Maker asked for in step 1, turned into a run or into a refusal shown at once without one.
import { noSeedFits, parseSeed, type Difficulty, type MazeKind, type MazeRequest, type RunAction } from '../../domain/maker-session/index.ts';

/** What the Maker asked for in step 1: a typed seed or a pick by difficulty, of one kind of maze, or nothing at all. */
export type MazeChoice =
  | { by: 'seed'; seedText: string; mazeKind: MazeKind }
  | { by: 'difficulty'; difficulty: Difficulty; mazeKind: MazeKind }
  | { by: 'nothing' };

/** A run to start, or the action that refuses the request. */
export type ChosenRun = { kind: 'run'; request: MazeRequest } | { kind: 'refused'; action: RunAction };

/** randomStart gives the seed a pick by difficulty starts from; it is asked for only when one is needed. */
export function chooseRun(choice: MazeChoice, randomStart: () => number): ChosenRun {
  switch (choice.by) {
    case 'nothing':
      return { kind: 'refused', action: { type: 'nothing-chosen' } };
    case 'difficulty': {
      const none = noSeedFits(choice.difficulty, choice.mazeKind);
      if (none) return { kind: 'refused', action: { type: 'refused', outcome: none } };
      return { kind: 'run', request: { by: 'difficulty', start: randomStart(), difficulty: choice.difficulty, mazeKind: choice.mazeKind } };
    }
    case 'seed': {
      const seed = parseSeed(choice.seedText);
      if (seed === null) return { kind: 'refused', action: { type: 'invalid', seedEntered: choice.seedText } };
      return { kind: 'run', request: { by: 'seed', seed, mazeKind: choice.mazeKind } };
    }
  }
}
