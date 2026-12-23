// Fetching one of the site's own files, such as a box part, for the full download or the 3D view of the present.

/** The file's bytes; throws when the site can't give it. */
export async function fetchFile(url: string, signal: AbortSignal): Promise<Uint8Array> {
  const response = await fetch(url, { signal });
  // Some hosts answer for a missing file with a page of the site and status 200.
  const isPage = response.headers.get('Content-Type')?.includes('text/html');
  if (!response.ok || isPage) throw new Error(`${url} could not be loaded`);
  return new Uint8Array(await response.arrayBuffer());
}
