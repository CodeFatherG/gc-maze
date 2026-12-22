// Drawer Production: the geometry kernel (manifold-3d, the same kernel and version as the reference
// generator). The browser loads the site's own copy (the worker build points 'manifold-3d' at
// vendor/manifold/manifold.js); Node tests load the npm release, which is byte-identical. Imported on demand,
// so a page or worker that can't load it still runs, and the failure is reported by the run that needed it.

import type { ManifoldToplevel } from 'manifold-3d';

let loading: Promise<ManifoldToplevel> | null = null;

/** The ready kernel module: { Manifold, Mesh, CrossSection, … }. A failed load is retried next call. */
export function loadEngine(): Promise<ManifoldToplevel> {
  if (!loading) {
    loading = (async () => {
      const { default: Module } = await import('manifold-3d');
      const M = await Module();
      M.setup();
      return M;
    })();
    loading.catch(() => {
      loading = null;
    });
  }
  return loading;
}
