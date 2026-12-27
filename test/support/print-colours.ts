// Pairs of print colours for the tests.
import assert from 'node:assert/strict';
import { NAMED_COLOURS, type PresentColours, type PrintColour } from '../../src/domain/print-kit/index.ts';

/** One of the site's named colours. */
export function named(name: string): PrintColour {
  const found = NAMED_COLOURS.find((colour) => colour.name === name);
  assert.ok(found, `a colour named ${name}`);
  return found;
}

export const pair = (box: string, ribbon: string): PresentColours => ({ box: named(box), ribbon: named(ribbon) });
