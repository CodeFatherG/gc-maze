// Print Kit: the settings every part prints with. Both the print notes and the print project take these from here. The rest
// comes from the slicer's own 0.20 mm preset for the printer.
export const PRINT_SETTINGS = Object.freeze({
  /** Percent. */
  infill: 10,
  infillPattern: 'gyroid',
  wallGenerator: 'Arachne',
  avoidCrossingWalls: true,
  /** For the parts without brim ears. */
  brim: false,
  skirt: false,
});
