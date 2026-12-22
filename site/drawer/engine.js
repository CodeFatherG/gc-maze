// Drawer Production: the geometry kernel (manifold-3d, the same kernel and version as the reference
// generator), served from the site's own copy. Imported on demand, so a page or worker that can't load it
// still runs, and the failure is reported by the run that needed it.

let loading = null;

/** The ready kernel module: { Manifold, Mesh, CrossSection, … }. A failed load is retried next call. */
export function loadEngine() {
  if (!loading) {
    loading = (async () => {
      const { default: Module } = await import('../vendor/manifold/manifold.js');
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
