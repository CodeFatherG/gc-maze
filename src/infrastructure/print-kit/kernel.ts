// Print Kit: the geometry kernel (manifold-3d), for engraving gift tags. Drawer Production loads the same one with code of its own, as no
// context uses another's infrastructure (decision 0013). The browser gets the site's own copy (tools/build.ts), Node the npm release.
import type { ManifoldToplevel } from 'manifold-3d';

let loading: Promise<ManifoldToplevel> | null = null;

async function load(): Promise<ManifoldToplevel> {
  const { default: Module } = await import('manifold-3d');
  const M = await Module();
  M.setup();
  return M;
}

/** The ready kernel, loaded once. After a load that failed, the next call tries again. */
export function loadKernel(): Promise<ManifoldToplevel> {
  loading ??= load().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}
