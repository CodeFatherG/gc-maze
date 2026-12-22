// The layer check: keeps the site's code in its layers and domain contexts, so a change inside one context never needs
// edits in another. The site's code lives in src/<layer>/<context>/ (layers: domain, application, infrastructure; the
// page is presentation), with each context's public face in its index.ts. Contexts reach each other only through that
// face, and only where the context map has an arrow (docs/domain/context-map.md).
// `npm test` runs it before the unit tests: `node tools/check-layers.ts` prints every import that breaks a rule and
// exits 1, or exits 0 when there is nothing to report.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** One import that breaks a rule: the importing file (relative to src/), the import as written, and the rule. */
export interface LayerViolation {
  file: string;
  imports: string;
  rule: string;
}

const LAYERS = ['domain', 'application', 'infrastructure', 'presentation'] as const;
type Layer = (typeof LAYERS)[number];
const CONTEXTS = ['maze-design', 'drawer-production', 'solution-guide', 'print-kit', 'maker-session'] as const;
type Context = (typeof CONTEXTS)[number];

/** The contexts each context may use: the arrows of the context map, read downstream to upstream. */
const MAP: Record<Context, readonly Context[]> = {
  'maze-design': [],
  'print-kit': [],
  'drawer-production': ['maze-design'],
  'solution-guide': ['maze-design'],
  'maker-session': ['maze-design', 'drawer-production', 'solution-guide', 'print-kit'],
};

/** The contexts the page may use, besides its own files. */
const PAGE_DOMAIN: readonly Context[] = ['maker-session', 'print-kit'];
const PAGE_OTHER_LAYERS: readonly Context[] = ['maker-session'];

const RULES = {
  outside: 'every file belongs to a layer (domain, application, infrastructure or presentation) and, outside presentation, a known context',
  outsideTarget: 'code is imported only from within the layers',
  outsideSrc: "the site's code imports nothing outside src/",
  domain: 'domain rules use no other layer',
  application: "the application layer uses the domain, its own context's infrastructure and other contexts' applications",
  infrastructure: 'infrastructure serves only its own context: its domain and its application',
  page: 'the page reaches the core only through Maker Session and the Print Kit',
  map: 'a context uses another only where the context map has an arrow',
  face: "another context's code is reached only through its public face, its index.ts",
  ui: 'only the page (presentation) uses React and Material UI',
  kernel: 'only Drawer Production (domain and infrastructure) uses the geometry kernel, manifold-3d',
} as const;

interface Place {
  layer: Layer;
  /** null only for presentation, which is the page, not a context. */
  context: Context | null;
}

/** Where a path relative to src/ lives, or null when it is outside the layers. */
function placeOf(file: string): Place | null {
  const [layer, context, ...rest] = file.split('/');
  if (layer === 'presentation') return context === undefined ? null : { layer, context: null };
  if (!(LAYERS as readonly string[]).includes(layer)) return null;
  if (!(CONTEXTS as readonly string[]).includes(context) || rest.length === 0) return null;
  return { layer: layer as Layer, context: context as Context };
}

/** Text that leads into a module name: `from`, `import` or `import(`. */
const LEADS_TO_MODULE = /(?:\bfrom|\bimport|\bimport\s*\()\s*$/;

/**
 * The code alone: comments removed, and every string blanked except a module name, so text that only mentions an
 * import is never taken for one.
 */
function codeOnly(source: string): string {
  let out = '';
  let quote: string | null = null;
  let start = 0;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (ch === '\\') {
        out += '  ';
        i++;
      } else if (ch === '\n' && quote !== '`') {
        // Only template literals span lines: a lone ' or " (JSX text, a regex) was never a string.
        quote = null;
        out += ch;
      } else if (ch === quote) {
        quote = null;
        out += ch;
        if (!LEADS_TO_MODULE.test(out.slice(0, start))) out = out.slice(0, start + 1) + ' '.repeat(out.length - start - 2) + ch;
      } else {
        out += ch;
      }
    } else if (ch === '/' && source[i + 1] === '/') {
      while (i < source.length && source[i] !== '\n') i++;
      out += '\n';
    } else if (ch === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end === -1 ? source.length : end + 1;
      out += ' ';
    } else {
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch;
        start = out.length;
      }
      out += ch;
    }
  }
  return out;
}

const FROM = /\b(?:import|export)\b[^'"`;]*?\bfrom\s*(['"])([^'"]+)\1/g;
const BARE = /\bimport\s*(['"])([^'"]+)\1/g;
const DYNAMIC = /\bimport\s*\(\s*(['"])([^'"]+)\1\s*\)/g;

/** Every module a source file imports, type-only, re-exports and dynamic imports included, in order. */
function importsOf(source: string): string[] {
  const code = codeOnly(source);
  const found: Array<[number, string]> = [];
  for (const pattern of [FROM, BARE, DYNAMIC]) {
    for (const match of code.matchAll(pattern)) found.push([match.index ?? 0, match[2]]);
  }
  return found.sort((a, b) => a[0] - b[0]).map(([, specifier]) => specifier);
}

const UI = /^(react|react-dom|@mui|@emotion)(\/|$)/;
const KERNEL = /^manifold-3d(\/|$)/;

/** The rule a package import breaks, or null. */
function packageRule(from: Place, specifier: string): string | null {
  if (UI.test(specifier)) return from.layer === 'presentation' ? null : RULES.ui;
  if (KERNEL.test(specifier)) {
    const ok = from.context === 'drawer-production' && (from.layer === 'domain' || from.layer === 'infrastructure');
    return ok ? null : RULES.kernel;
  }
  return null;
}

/** May code in this layer and context use that layer at all (L-3)? The rule it breaks, or null. */
function layerRule(from: Place, to: Place): string | null {
  const own = from.context === to.context;
  switch (from.layer) {
    case 'domain':
      return to.layer === 'domain' ? null : RULES.domain;
    case 'application':
      return to.layer === 'domain' || to.layer === 'application' || (to.layer === 'infrastructure' && own)
        ? null
        : RULES.application;
    case 'infrastructure':
      return to.layer !== 'presentation' && own ? null : RULES.infrastructure;
    case 'presentation': {
      if (to.layer === 'presentation') return null;
      const allowed = to.layer === 'domain' ? PAGE_DOMAIN : PAGE_OTHER_LAYERS;
      return to.context && allowed.includes(to.context) ? null : RULES.page;
    }
  }
}

/** The rule one import breaks, or null. */
function ruleFor(file: string, from: Place, specifier: string): string | null {
  if (!specifier.startsWith('.')) return packageRule(from, specifier);
  const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier));
  if (target.startsWith('../')) return RULES.outsideSrc;
  const to = placeOf(target);
  if (!to) return RULES.outsideTarget;
  const broken = layerRule(from, to);
  if (broken) return broken;
  if (from.context === to.context) return null;
  // Another context (the page is not one): the map, then the public face.
  if (from.context && !MAP[from.context].includes(to.context!)) return RULES.map;
  return target === `${to.layer}/${to.context}/index.ts` ? null : RULES.face;
}

/** Check a set of source files, keyed by their path relative to src/ (forward slashes). */
export function checkLayers(files: Record<string, string>): LayerViolation[] {
  const found: LayerViolation[] = [];
  for (const [file, source] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
    const from = placeOf(file);
    if (!from) {
      found.push({ file, imports: '', rule: RULES.outside });
      continue;
    }
    for (const specifier of importsOf(source)) {
      const rule = ruleFor(file, from, specifier);
      if (rule) found.push({ file, imports: specifier, rule });
    }
  }
  return found;
}

/** Every .ts and .tsx file under a folder, as forward-slash paths relative to it. */
function sourceFiles(dir: string, under = ''): string[] {
  return fs.readdirSync(path.join(dir, under), { withFileTypes: true }).flatMap((entry) => {
    const rel = under ? `${under}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return sourceFiles(dir, rel);
    return /\.tsx?$/.test(entry.name) ? [rel] : [];
  });
}

/** Check every source file of the site (src/). */
export function checkSite(srcDir: string): LayerViolation[] {
  return checkLayers(Object.fromEntries(sourceFiles(srcDir).map((file) => [file, fs.readFileSync(path.join(srcDir, file), 'utf8')])));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
  const found = checkSite(src);
  for (const { file, imports, rule } of found) {
    console.error(`src/${file}${imports ? `: imports '${imports}'` : ''}: ${rule}`);
  }
  if (found.length > 0) {
    console.error(`\nLayer check: ${found.length} import(s) cross a layer or context bound.`);
    process.exit(1);
  }
  console.log('Layer check: every import keeps to its layer and context.');
}
