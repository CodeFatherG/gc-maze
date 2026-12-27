// Print Kit: how every part prints. Both the print notes and the print project take these from here. No supports, no brim and avoid
// crossing walls are yes or no, so each writes those in its own way: change them in both (print-notes.ts and Maker Session's print-project.ts).
export const PRINT_SETTINGS = Object.freeze({
  /** mm */
  layerHeight: 0.2,
  walls: 2,
  topLayers: 5,
  bottomLayers: 3,
  /** Percent. */
  infill: 10,
  infillPattern: 'gyroid',
  wallGenerator: 'Arachne',
});
