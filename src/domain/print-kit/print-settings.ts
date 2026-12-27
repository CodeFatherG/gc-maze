// Print Kit: how every part prints. Both the print notes and the print project take these from here.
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
  supports: false,
  brim: false,
  avoidCrossingWalls: true,
});
