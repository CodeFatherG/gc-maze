// Print Kit: where the box top, box base and drawer get their brim ears, small discs that hold the outer corners down on the bed (BR-38).
// The outside of these parts is the same for every base and every maze, so the places are too.

/** The middle of an ear, in mm from the middle of the part as its file lies: to the right, then to the back. */
export type EarCentre = readonly [x: number, y: number];

/** mm. */
export const EAR_RADIUS = 5;

/** The four corners of the box top and the box base. */
export const BOX_EARS: readonly EarCentre[] = Object.freeze([[-48.5, -50], [48.5, -50], [48.5, 50], [-48.5, 50]] as const);

/** The drawer's back corners, clear of where the maze opens between them, the ends of its wide front, and its front tab. */
export const DRAWER_EARS: readonly EarCentre[] =
  Object.freeze([[-30.5, 49.7], [30.5, 49.7], [-48.5, -45.6], [48.5, -45.6], [-9, -49.7], [9, -49.7]] as const);
