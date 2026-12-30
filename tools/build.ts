// Bundles the page (src/presentation/main.tsx) into site/build/app.js, the one script site/index.html loads; the 3D view's
// code into site/build/drawer-scene.js, which the page loads only once there is a drawer to show; and the maze, print
// project and gift tag workers into site/maze-worker.js, site/print-project-worker.js and site/gift-tag-worker.js beside index.html, where
// the page starts them. A release publishes the site/ that CI built and tested. `--watch` rebuilds all five on change.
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

/** The page asks for the 3D view's code by its address, so none of it is in the page's own script. */
const separateDrawerScene: esbuild.Plugin = {
  name: 'separate-drawer-scene',
  setup(build) {
    build.onResolve({ filter: /\/drawer-scene\.ts$/ }, () => ({ path: './drawer-scene.js', external: true }));
  },
};

export const pageOptions: esbuild.BuildOptions = {
  ...shared,
  entryPoints: ['src/presentation/main.tsx'],
  outfile: 'site/build/app.js',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [separateDrawerScene],
};

export const drawerSceneOptions: esbuild.BuildOptions = {
  ...shared,
  entryPoints: ['src/presentation/drawer-scene.ts'],
  outfile: 'site/build/drawer-scene.js',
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

export const projectWorkerOptions: esbuild.BuildOptions = {
  ...shared,
  entryPoints: ['src/infrastructure/maker-session/worker/print-project-worker.ts'],
  outfile: 'site/print-project-worker.js',
};

export const giftTagWorkerOptions: esbuild.BuildOptions = {
  ...shared,
  entryPoints: ['src/infrastructure/maker-session/worker/gift-tag-worker.ts'],
  outfile: 'site/gift-tag-worker.js',
  plugins: [siteKernel],
};

/** Build only when run as a script, so tests can import the options without starting a build. */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = [pageOptions, drawerSceneOptions, workerOptions, projectWorkerOptions, giftTagWorkerOptions];
  if (process.argv.includes('--watch')) {
    for (const options of all) await (await esbuild.context(options)).watch();
  } else {
    await Promise.all(all.map((options) => esbuild.build(options)));
  }
}
