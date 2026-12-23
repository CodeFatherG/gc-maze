// The 3D picture of the drawer, and the only code that uses three.js. It is far bigger than the rest of the page, so the
// page loads it only when there is a drawer to show (components/DrawerView.tsx): never import it outright.
import {
  Color, DirectionalLight, EdgesGeometry, HemisphereLight, LineBasicMaterial, LineSegments, MathUtils, Mesh,
  MeshStandardMaterial, PerspectiveCamera, Scene, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';

/** A drawer on show. Angles are in radians. */
export interface DrawerScene {
  /** Turn the drawer to the left and tip its near end up; a negative angle goes the other way. */
  turn(left: number, up: number): void;
  /** Make it look this many times bigger; less than 1 makes it smaller. */
  zoom(times: number): void;
  /** Put the drawer back as it was first shown. */
  reset(): void;
  recolour(colour: string): void;
  /** Stop drawing and give the canvas's memory back. The canvas can't be used again. */
  dispose(): void;
}

/** More than this costs a phone a lot of drawing for a difference nobody sees. */
const MAX_DENSITY = 2;
/** How much the camera takes in, across the canvas's shorter side. */
const FIELD_OF_VIEW = 35;
/** From above the maze, leaning back enough for the grooves to show their depth, and turned a little. */
const START_TILT = 0.6;
const START_TURN = -0.3;

/**
 * Draw this drawer file (binary STL) on a new canvas, and let the Maker turn it (drag, or one finger), zoom (wheel or
 * pinch) and move it (right button, or two fingers). Throws when the browser can't show 3D.
 */
export function showDrawer(canvas: HTMLCanvasElement, stl: ArrayBuffer, colour: string): DrawerScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });

  // The file lies as it prints, with the maze underneath. Turn it over, its front panel away from the viewer.
  const shape = new STLLoader().parse(stl);
  shape.center();
  shape.rotateX(Math.PI / 2);
  shape.computeBoundingSphere();
  const radius = shape.boundingSphere!.radius; // just computed
  const plastic = new MeshStandardMaterial({ roughness: 0.85, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  // Lines along every edge, so the shallow grooves can be read from any side.
  const edges = new EdgesGeometry(shape, 30);
  const ink = new LineBasicMaterial();

  const scene = new Scene();
  scene.add(new Mesh(shape, plastic), new LineSegments(edges, ink), new HemisphereLight(0xffffff, 0x999999, 1.6));
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, radius / 50, radius * 20);
  const lamp = new DirectionalLight(0xffffff, 2);
  camera.add(lamp); // it moves with the viewer, so no side is ever dark
  scene.add(camera);

  // The drawer is flat, so it can come closer than a ball of its size could.
  const distance = (0.85 * radius) / Math.sin(MathUtils.degToRad(FIELD_OF_VIEW / 2));
  camera.position.setFromSphericalCoords(distance, START_TILT, START_TURN);
  // Well to the upper left of the viewer: light from straight ahead would flatten the grooves.
  lamp.position.set(-0.6, 0.8, 0.4).multiplyScalar(distance);
  const controls = new OrbitControls(camera, canvas);
  controls.minDistance = distance / 5;
  controls.maxDistance = distance * 2;
  controls.saveState();

  // Drawn only when something changes, so an open view costs nothing while the Maker reads.
  const draw = () => renderer.render(scene, camera);
  const fit = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_DENSITY));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const half = Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2));
    camera.fov = 2 * MathUtils.radToDeg(Math.atan(half / Math.min(1, camera.aspect)));
    camera.updateProjectionMatrix();
    draw();
  };
  const recolour = (to: string) => {
    plastic.color.set(to);
    ink.color.copy(new Color(to).multiplyScalar(0.3));
    draw();
  };

  controls.addEventListener('change', draw);
  // A phone may take the canvas's memory back while the Maker is elsewhere; three.js then sets it up again.
  canvas.addEventListener('webglcontextrestored', draw);
  const resized = new ResizeObserver(fit);
  resized.observe(canvas);
  // A window moved to a sharper screen keeps its size, so watch the density too. Each query only knows one density.
  let density: MediaQueryList;
  const refit = () => {
    density?.removeEventListener('change', refit);
    density = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    density.addEventListener('change', refit);
    fit();
  };
  refit();
  recolour(colour);

  return {
    turn(left, up) {
      controls.rotateLeft(-left);
      controls.rotateUp(-up);
    },
    zoom: (times) => controls.dollyIn(1 / times),
    reset: () => controls.reset(),
    recolour,
    dispose() {
      resized.disconnect();
      density.removeEventListener('change', refit);
      canvas.removeEventListener('webglcontextrestored', draw);
      controls.dispose();
      for (const part of [shape, edges, plastic, ink]) part.dispose();
      renderer.dispose();
      // Browsers keep only a few of these per page, and wait to clean up. Let go of this one now.
      renderer.forceContextLoss();
    },
  };
}
