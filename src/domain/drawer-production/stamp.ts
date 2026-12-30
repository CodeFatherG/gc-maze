// Drawer Production: the maker's stamp, the PapaG logo, engraved in the card pocket's floor.
import type { CrossSection, Manifold, ManifoldToplevel, Vec3 } from 'manifold-3d';
import type { Scope } from './scope.ts';

const STAMP_W = 19.0;
/** The floor over a maze groove is at least 1.0 mm thick, so this leaves at least 0.6 mm (three printed layers) there. */
const STAMP_DEPTH = 0.4;

// The logo as drawn in docs/papag-logo.svg, in the drawing's own units: a round G cut into rows of stripes.
const LOGO_R = 38.5;
/** The round hole in the middle of the G. */
const COUNTER_R = 21.5;
const ROWS = 8;
const ROW_PITCH = 10;
const STRIPE_H = 7;
/** Counted from 0 at the top: the row where the G is open on the right, and the row its crossbar is in. */
const OPEN_ROW = 3;
const BAR_ROW = 4;
/** How far right of the middle the crossbar starts. */
const BAR_X = 1.5;
/** Enough sides that a round edge is within 0.001 mm of a true circle. */
const CIRCLE_SIDES = 256;

/** The logo's 11 stripes, STAMP_W across and centred on (0, 0), with the top of the G towards the back of the drawer. */
function logo(M: ManifoldToplevel, s: Scope): CrossSection {
  const circle = (r: number) => s.keep(M.CrossSection.circle(r, CIRCLE_SIDES));
  /** Row `row` from `x` to the right edge. */
  const stripe = (row: number, x: number) =>
    s.keep(s.keep(M.CrossSection.square([LOGO_R - x, STRIPE_H])).translate([x, LOGO_R - row * ROW_PITCH - STRIPE_H]));
  const disc = circle(LOGO_R);
  const ring = s.keep(s.keep(disc.subtract(circle(COUNTER_R))).subtract(stripe(OPEN_ROW, 0)));
  const letter = s.keep(ring.add(s.keep(disc.intersect(stripe(BAR_ROW, BAR_X)))));
  const rows = s.keep(M.CrossSection.union(Array.from({ length: ROWS }, (_, row) => stripe(row, -LOGO_R))));
  return s.keep(s.keep(letter.intersect(rows)).scale(STAMP_W / (2 * LOGO_R)));
}

/** What to cut from a drawer to stamp a floor whose surface is centred on `centre`. */
export function stampCut(M: ManifoldToplevel, s: Scope, [x, y, z]: Vec3): Manifold {
  // It reaches 1 mm above the floor, so no skin is left over the stamp.
  return s.keep(s.keep(logo(M, s).extrude(STAMP_DEPTH + 1)).translate([x, y, z - STAMP_DEPTH]));
}
