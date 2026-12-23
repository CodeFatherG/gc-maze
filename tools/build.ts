// Bundles the page (src/presentation/main.tsx) into site/build/app.js, the one script site/index.html loads, and the maze
// worker into site/maze-worker.js beside index.html, where the page starts it.
// The static host runs `npm ci && npm run build` and publishes site/. `--watch` rebuilds both on change.
import * as esbuild from 'esbuild';
import { pathToFileURL } from 'node:url';

const shared: esbuild.BuildOptions = {
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  sourcemap: false,
  logLevel: 'info',
};

export const pageOptions: esbuild.BuildOptions = {
  ...shared,
  entryPoints: ['src/presentation/main.tsx'],
  outfile: 'site/build/app.js',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
};

/** The browser loads the geometry kernel from the site's own copy, beside the worker, never from npm. */
const siteKernel: esbuild.Plugin = {
  name: 'site-kernel',
  setup(build) {
    build.onResolve({ filter: /^manifold-3d$/ }, () => ({ path: './vendor/manifold/manifold.js', external: true }));
  },
};

export const workerOptions: esbuild.BuildOptions = {
  ...shared,
  entryPoints: ['src/infrastructure/maker-session/worker/maze-worker.ts'],
  outfile: 'site/maze-worker.js',
  plugins: [siteKernel],
};

/** Build only when run as a script, so tests can import the options without starting a build. */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = [pageOptions, workerOptions];
  if (process.argv.includes('--watch')) {
    for (const options of all) await (await esbuild.context(options)).watch();
  } else {
    await Promise.all(all.map((options) => esbuild.build(options)));
  }
}
