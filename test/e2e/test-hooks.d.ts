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
  __statuses: Array<string | null>;
  __longTasks: Array<{ start: number; duration: number }>;
  __crashNextRun: boolean;
  __failNextRun: 'crash' | 'fit test' | null;
  __runs: unknown[];
  __doneAt: number | null;
  __printCalls: PrintCall[];
  __lastWorker: Worker;
  __shared: ShareData[];
}
