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
  unreadable: 'a dynamic import names its module as one plain string, so the check can read it',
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
 * After one of these, a quote starts a string. Elsewhere, as in page text (`Don't`), it is just a character: JavaScript
 * never puts a string straight after a word or a closing bracket (in page text, a `}` closes an expression: `{seed}'s`).
 */
const BEFORE_STRING =
  /(?:^|=>|[(,=:[!&|?{;+\-*%~^<]|\b(?:return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await|from|import|export|as|satisfies|extends|keyof|default))\s*$/;
/** After one of these, a `/` starts a pattern (a regular expression), not a division. */
const BEFORE_PATTERN = /(?:^|=>|[(,=:[!&|?{};+\-*%~^]|\b(?:return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await))\s*$/;

/**
 * The code alone: comments removed, and the text of every string, template and pattern blanked, except a module name,
 * so text that only mentions an import is never taken for one. The code inside a template's `${...}` stays code.
 */
function codeOnly(source: string): string {
  return lex(source, 0, false).out;
}

/** Lex code from `i`; with `inTemplate`, stop at the `}` that closes a template's `${`. */
function lex(source: string, i: number, inTemplate: boolean): { out: string; end: number } {
  let out = '';
  let depth = 0;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (inTemplate && ch === '}' && depth === 0) return { out, end: i };
    if (ch === '{') depth++;
    if (ch === '}') depth--;
    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      const close = source.indexOf('*/', i + 2);
      out += ' ';
      i = close === -1 ? source.length : close + 2;
      continue;
    }
    if ((ch === "'" || ch === '"') && BEFORE_STRING.test(out)) {
      const { text, end } = quoted(source, i);
      out += LEADS_TO_MODULE.test(out) ? text : blank(text);
      i = end;
      continue;
    }
    if (ch === '`') {
      const { text, end } = template(source, i, LEADS_TO_MODULE.test(out));
      out += text;
      i = end;
      continue;
    }
    // In page code a '/' before '>' closes a tag, and one after '<' (not in the list) is a closing tag.
    if (ch === '/' && next !== '>' && BEFORE_PATTERN.test(out)) {
      const end = patternEnd(source, i);
      if (end !== -1) {
        out += blank(source.slice(i, end));
        i = end;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return { out, end: i };
}

/** A '...' or "..." string from its opening quote. It ends at its quote, or at a line break: only templates span lines,
 * so a lone quote (an apostrophe in page text) was never a string. */
function quoted(source: string, i: number): { text: string; end: number } {
  const quote = source[i];
  let j = i + 1;
  while (j < source.length && source[j] !== quote && source[j] !== '\n') j += source[j] === '\\' ? 2 : 1;
  const end = source[j] === quote ? j + 1 : j;
  return { text: source.slice(i, end), end };
}

/** A `...` template from its opening backtick: its text blanked, the code in each `${...}` lexed as code. A plain
 * template that names a module (`import(`...`)`) keeps its text. */
function template(source: string, i: number, namesModule: boolean): { text: string; end: number } {
  let text = '`';
  let literal = '';
  let code = false;
  let j = i + 1;
  while (j < source.length && source[j] !== '`') {
    if (source[j] === '\\') {
      literal += source.slice(j, j + 2);
      j += 2;
    } else if (source[j] === '$' && source[j + 1] === '{') {
      text += blank(literal) + '${';
      literal = '';
      code = true;
      const inner = lex(source, j + 2, true);
      text += inner.out + '}';
      j = inner.end + 1;
    } else {
      literal += source[j++];
    }
  }
  text += (namesModule && !code ? literal : blank(literal)) + '`';
  return { text, end: Math.min(j + 1, source.length) };
}

/** Where a pattern that starts at `i` ends (after its flags), or -1 when the line ends first, so it was a division. */
function patternEnd(source: string, i: number): number {
  let inClass = false;
  for (let j = i + 1; j < source.length; j++) {
    const ch = source[j];
    if (ch === '\n') return -1;
    if (ch === '\\') j++;
    else if (ch === '[') inClass = true;
    else if (ch === ']') inClass = false;
    else if (ch === '/' && !inClass) {
      let end = j + 1;
      while (/[a-z]/i.test(source[end] ?? '')) end++;
      return end;
    }
  }
  return -1;
}

/** The same length of text with only its line breaks kept. */
const blank = (text: string): string => text.replace(/[^\n]/g, ' ');

const FROM = /\b(?:import|export)\b[^'"`;]*?\bfrom\s*(['"])([^'"]+)\1/g;
const BARE = /\bimport\s*(['"])([^'"]+)\1/g;
const DYNAMIC = /\bimport\s*\(\s*(['"`])([^'"`]+)\1\s*[,)]/g;

const DYNAMIC_CALL = /\bimport\s*\(/g;
const PLAIN_ARGUMENT = /^\s*(?:'[^']+'|"[^"]+"|`[^`$]+`)\s*[,)]/;

/**
 * Every module a source file imports, type-only, re-exports and dynamic imports included, in order; and every dynamic
 * import whose module is not one plain string, which the check cannot read.
 */
function importsOf(source: string): { modules: string[]; unreadable: string[] } {
  const code = codeOnly(source);
  const found: Array<[number, string]> = [];
  for (const pattern of [FROM, BARE, DYNAMIC]) {
    for (const match of code.matchAll(pattern)) found.push([match.index ?? 0, match[2]]);
  }
  const unreadable: string[] = [];
  for (const match of code.matchAll(DYNAMIC_CALL)) {
    const rest = code.slice((match.index ?? 0) + match[0].length);
    if (!PLAIN_ARGUMENT.test(rest)) unreadable.push(`import(${rest.slice(0, 40).replace(/\s+/g, ' ').trim()}`);
  }
  return { modules: found.sort((a, b) => a[0] - b[0]).map(([, specifier]) => specifier), unreadable };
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
    const { modules, unreadable } = importsOf(source);
    for (const specifier of modules) {
      const rule = ruleFor(file, from, specifier);
      if (rule) found.push({ file, imports: specifier, rule });
    }
    for (const call of unreadable) found.push({ file, imports: call, rule: RULES.unreadable });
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
