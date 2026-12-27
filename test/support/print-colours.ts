// Pairs of print colours for the tests.
import { named, type ColourName, type PresentColours } from '../../src/domain/print-kit/index.ts';

export const pair = (box: ColourName, ribbon: ColourName): PresentColours => ({ box: named(box), ribbon: named(ribbon) });
