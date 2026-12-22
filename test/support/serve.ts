// Local static server for the site in site/. It applies site/_headers the way the static host
// does (rules for "/*" and for the exact request path), so tests run under the real
// Content-Security-Policy. It starts even when site/ doesn't exist yet and then answers 404.
// GET /__health always answers 200, so the test runner can tell the server is up.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'site');
const PORT = Number(process.env.PORT || 4173);
const HOST = '127.0.0.1';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.stl': 'model/stl',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

/** One rule of a _headers file: a path pattern and its headers. */
export interface HeaderRule {
  pattern: string;
  headers: Array<[name: string, value: string]>;
}

/** Parse a _headers file into [{ pattern, headers: [[name, value]] }]. */
export function parseHeaders(text: string): HeaderRule[] {
  const rules: HeaderRule[] = [];
  let current: HeaderRule | null = null;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    if (!/^\s/.test(raw)) {
      current = { pattern: raw.trim(), headers: [] };
      rules.push(current);
    } else if (current) {
      const line = raw.trim();
      const i = line.indexOf(':');
      if (i > 0) current.headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
    }
  }
  return rules;
}

async function headersFor(urlPath: string): Promise<Array<[name: string, value: string]>> {
  let text;
  try {
    text = await fs.readFile(path.join(ROOT, '_headers'), 'utf8');
  } catch {
    return [];
  }
  return parseHeaders(text)
    .filter((r) => r.pattern === '/*' || r.pattern === urlPath)
    .flatMap((r) => r.headers);
}

const server = http.createServer(async (req, res) => {
  let urlPath: string;
  try {
    urlPath = decodeURIComponent(new URL(req.url ?? '/', `http://${HOST}`).pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (urlPath === '/__health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
    return;
  }
  const rel = urlPath.endsWith('/') ? urlPath + 'index.html' : urlPath;
  const file = path.resolve(ROOT, '.' + rel);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
    res.writeHead(404).end('Not found');
    return;
  }
  let body: Buffer;
  try {
    body = await fs.readFile(file);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }
  for (const [name, value] of await headersFor(urlPath)) res.setHeader(name, value);
  res.setHeader('Content-Type', TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-store');
  res.writeHead(200).end(body);
});

// Listen only when run directly (tests import parseHeaders without starting a server).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(PORT, HOST, () => {
    console.log(`Serving ${ROOT} at http://${HOST}:${PORT}/`);
  });
}
