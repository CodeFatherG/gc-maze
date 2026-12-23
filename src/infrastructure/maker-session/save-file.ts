// Maker Session: saving a file to the Maker's device.

/** Save the bytes as a file with this name, through a temporary link. */
export function saveFile(name: string, bytes: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers read the URL after click() returns, so release it a little later.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
