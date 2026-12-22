// Bundles the page (src/main.jsx) into site/build/app.js, the one script site/index.html loads.
// The static host runs `npm ci && npm run build` and publishes site/. `--watch` rebuilds on change.
import * as esbuild from 'esbuild';
import { pathToFileURL } from 'node:url';

export const pageOptions: esbuild.BuildOptions = {
  entryPoints: ['src/main.jsx'],
  outfile: 'site/build/app.js',
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  sourcemap: false,
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'info',
};

/** Build only when run as a script, so tests can import the options without starting a build. */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--watch')) {
    const ctx = await esbuild.context(pageOptions);
    await ctx.watch();
  } else {
    await esbuild.build(pageOptions);
  }
}
