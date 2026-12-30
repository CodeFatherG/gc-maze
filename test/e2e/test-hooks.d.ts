// What the browser tests install in the page to watch it. The site itself never sets any of these.

/** A colour as the layout checks read it. */
interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** Colour and contrast helpers the layout checks install in the page. */
interface ColourHelpers {
  parse(c: string): Rgba;
  ratio(a: Rgba, b: Rgba): number;
  blend(fg: Rgba, bg: Rgba): Rgba;
  bgOf(el: Element): Rgba;
  visible(el: Element): boolean;
}

/** What the page looked like each time it asked to print. */
interface PrintCall {
  marker: boolean;
  h1: boolean;
  image: boolean;
  natural: [width: number, height: number] | null;
}

interface Window {
  __cspViolations: string[];
  __wc: ColourHelpers;
  __heldMessages: Array<() => void>;
  __longTasks: Array<{ start: number; duration: number }>;
  __runs: unknown[];
  __doneAt: number | null;
  __printCalls: PrintCall[];
  /** Every picture the page made, by its address. */
  __pictures: Record<string, Blob>;
  __sheetLoads: number;
  __timesLoading: number;
  __lastWorker: Worker;
  __shared: ShareData[];
}
