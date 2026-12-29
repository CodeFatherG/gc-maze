// The 3D pictures, of the drawer and of the whole present, and the only code that uses three.js. It is far bigger than the
// rest of the page, so the page loads it only when there is something to show (hooks/useSceneCode.ts): never import it outright.
import {
  Color, DirectionalLight, EdgesGeometry, HemisphereLight, LineBasicMaterial, LineSegments, MathUtils, Mesh,
  MeshStandardMaterial, PerspectiveCamera, Scene, WebGLRenderer, type BufferGeometry, type Object3D,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { movedOff, type PartColour, type Place, type WayOff } from '../domain/print-kit/index.ts';

/** A picture to turn around. Angles are in radians. */
export interface SceneView {
  /** Turn it to the left and tip its near end up; a negative angle goes the other way. */
  turn(left: number, up: number): void;
  /** Make it look this many times bigger; less than 1 makes it smaller. */
  zoom(times: number): void;
  /** Put it back as it was first shown. */
  reset(): void;
  /** Stop drawing and give the canvas's memory back. The canvas can't be used again. */
  dispose(): void;
}

/** A drawer on show. */
export interface DrawerScene extends SceneView {
  recolour(colour: string): void;
}

export type PartColours = Readonly<Record<PartColour, string>>;

/** A part to show in the present. */
export interface ScenePart {
  /** Two parts with the same name are the same part. */
  name: string;
  /** Its file (binary STL). */
  stl: ArrayBuffer;
  colour: PartColour;
  place: Place;
  off: WayOff | null;
}

/** A whole present on show; empty until it is given parts. */
export interface PresentScene extends SceneView {
  /**
   * Show these parts and no others, all at once, from the angle the Maker has turned to. True once they are drawn; false when
   * newer parts, or dispose, came first. Rejects when a file can't be read, and what was on show then stays.
   */
  setParts(parts: readonly ScenePart[]): Promise<boolean>;
  /** Take the present apart: 0 is put together, 1 all apart. It stays so for the parts that follow. */
  takeApart(apart: number): void;
  recolour(colours: PartColours): void;
}

/** More than this costs a phone a lot of drawing for a difference nobody sees. */
const MAX_DENSITY = 2;
/** How much the camera takes in, across the canvas's shorter side. */
const FIELD_OF_VIEW = 35;

/** Where the Maker first sees it from. */
interface Start {
  /** The size of the ball around everything there is to see, which is centred on the origin. */
  radius: number;
  /** How far away, against where that ball just fits: less than 1 is closer. */
  distance: number;
  /** Radians down from straight above, and round to the viewer's right. */
  tilt: number;
  turn: number;
}

interface Stage extends SceneView {
  add(...things: Object3D[]): void;
  remove(...things: Object3D[]): void;
  /** Drawn only when something changes, so an open view costs nothing while the Maker reads. */
  draw(): void;
}

/**
 * An empty picture on a new canvas, which the Maker can turn (drag, or one finger), zoom (wheel or pinch) and move (right
 * button, or two fingers). Throws when the browser can't show 3D.
 */
function openStage(canvas: HTMLCanvasElement, start: Start): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, 0x999999, 1.6));
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, start.radius / 50, start.radius * 20);
  const lamp = new DirectionalLight(0xffffff, 2);
  camera.add(lamp); // it moves with the viewer, so no side is ever dark
  scene.add(camera);

  const distance = (start.distance * start.radius) / Math.sin(MathUtils.degToRad(FIELD_OF_VIEW / 2));
  camera.position.setFromSphericalCoords(distance, start.tilt, start.turn);
  // Well to the upper left of the viewer: light from straight ahead would flatten the grooves.
  lamp.position.set(-0.6, 0.8, 0.4).multiplyScalar(distance);
  const controls = new OrbitControls(camera, canvas);
  controls.minDistance = distance / 5;
  controls.maxDistance = distance * 2;
  controls.saveState();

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

  return {
    add: (...things) => void scene.add(...things),
    remove: (...things) => void scene.remove(...things),
    draw,
    turn(left, up) {
      controls.rotateLeft(-left);
      controls.rotateUp(-up);
    },
    zoom: (times) => controls.dollyIn(1 / times),
    reset: () => controls.reset(),
    dispose() {
      resized.disconnect();
      density.removeEventListener('change', refit);
      canvas.removeEventListener('webglcontextrestored', draw);
      controls.dispose();
      renderer.dispose();
      // Browsers keep only a few of these per page, and wait to clean up. Let go of this one now.
      renderer.forceContextLoss();
    },
  };
}

/** A printed part: its plastic, and lines along every edge, so shallow shapes can be read from any side. */
interface Print {
  things: [Mesh, LineSegments];
  recolour(colour: string): void;
  dispose(): void;
}

function print(shape: BufferGeometry): Print {
  const plastic = new MeshStandardMaterial({ roughness: 0.85, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const edges = new EdgesGeometry(shape, 30);
  const ink = new LineBasicMaterial();
  return {
    things: [new Mesh(shape, plastic), new LineSegments(edges, ink)],
    recolour(colour) {
      plastic.color.set(colour);
      ink.color.copy(new Color(colour).multiplyScalar(0.3));
    },
    dispose() {
      for (const part of [shape, edges, plastic, ink]) part.dispose();
    },
  };
}

/** Draw this drawer file (binary STL) on a new canvas. Throws when the browser can't show 3D. */
export function showDrawer(canvas: HTMLCanvasElement, stl: ArrayBuffer, colour: string): DrawerScene {
  // The file lies as it prints, with the maze underneath. Turn it over, its front panel away from the viewer.
  const shape = new STLLoader().parse(stl);
  shape.center();
  shape.rotateX(Math.PI / 2);
  shape.computeBoundingSphere();
  // From above the maze, leaning back enough for the grooves to show their depth, and turned a little. The drawer is
  // flat, so it can come closer than a ball of its size could.
  const { radius } = shape.boundingSphere!; // just computed
  const stage = openStage(canvas, { radius, distance: 0.85, tilt: 0.6, turn: -0.3 });
  const drawer = print(shape);
  stage.add(...drawer.things);
  const recolour = (to: string) => {
    drawer.recolour(to);
    stage.draw();
  };
  recolour(colour);
  return {
    turn: stage.turn,
    zoom: stage.zoom,
    reset: stage.reset,
    recolour,
    dispose() {
      drawer.dispose();
      stage.dispose();
    },
  };
}

/** The point in the box's frame (Place) to look at, and the ball around it to fit in (mm), with room for the tallest bow. */
const PRESENT_MIDDLE = [0, 50, 34] as const;
const PRESENT_RADIUS = 82;

/** The part where it goes in the finished present, which stands around the origin with its front to the viewer. */
function inPlace({ stl, place: { tipped, turned, at } }: ScenePart): BufferGeometry {
  const shape = new STLLoader().parse(stl);
  if (!shape.getAttribute('position')?.count) throw new Error('not a part file');
  const [x, y, z] = at.map((to, axis) => to - PRESENT_MIDDLE[axis]);
  shape.rotateX(MathUtils.degToRad(tipped));
  shape.rotateZ(MathUtils.degToRad(turned));
  shape.translate(x, y, z);
  shape.rotateX(-Math.PI / 2); // up is z in the box's frame, and y here
  return shape;
}

/** Put a part that was drawn in its place where it is once the present is `apart`. */
function moveOff({ things }: Print, off: WayOff | null, apart: number): void {
  const { turned, by: [x, y, z] } = movedOff(off, apart);
  for (const thing of things) {
    thing.rotation.y = MathUtils.degToRad(turned); // y goes up through the middle of the box: anticlockwise from above, as in WayOff
    thing.position.set(x, z, -y);
  }
}

/** Let the page answer the Maker before going on. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve));

/** Open a picture of the present on a new canvas. Throws when the browser can't show 3D. */
export function showPresent(canvas: HTMLCanvasElement, colours: PartColours): PresentScene {
  // From the front, above the bow and a little to one side.
  const stage = openStage(canvas, { radius: PRESENT_RADIUS, distance: 0.95, tilt: 1.05, turn: -0.5 });
  let onShow = new Map<string, { print: Print; colour: PartColour; off: WayOff | null }>();
  let paint = colours;
  let apart = 0;
  let latest = 0;

  return {
    turn: stage.turn,
    zoom: stage.zoom,
    reset: stage.reset,
    async setParts(parts) {
      const asked = ++latest;
      const next: typeof onShow = new Map();
      const added: Print[] = [];
      const dropAdded = () => added.forEach((made) => made.dispose());
      for (const part of parts) {
        let made = onShow.get(part.name);
        if (!made) {
          await breathe(); // a part can take a phone a good while
          if (asked !== latest) {
            dropAdded();
            return false;
          }
          try {
            made = { print: print(inPlace(part)), colour: part.colour, off: part.off };
          } catch (error) {
            dropAdded();
            throw error;
          }
          added.push(made.print);
        }
        next.set(part.name, made);
      }
      for (const [name, { print: gone }] of onShow) {
        if (next.has(name)) continue;
        stage.remove(...gone.things);
        gone.dispose();
      }
      for (const made of added) stage.add(...made.things);
      onShow = next;
      for (const { print: made, colour, off } of onShow.values()) {
        made.recolour(paint[colour]);
        moveOff(made, off, apart);
      }
      stage.draw();
      return true;
    },
    takeApart(to) {
      apart = to;
      for (const { print: made, off } of onShow.values()) moveOff(made, off, apart);
      stage.draw();
    },
    recolour(to) {
      paint = to;
      for (const { print: made, colour } of onShow.values()) made.recolour(paint[colour]);
      stage.draw();
    },
    dispose() {
      latest++;
      for (const { print: made } of onShow.values()) made.dispose();
      stage.dispose();
    },
  };
}
