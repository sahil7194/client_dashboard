/** The name a user sees for a stored path: `uploads/<24 hex>-<name>` → `<name>` (as in the console). */
export function uploadName(path: string): string {
  const base = path.split('/').pop() ?? path;
  return base.replace(/^[a-f0-9]{24}-/, '');
}

/** `PDF`, `JPG` or `PNG` from a name or path, for the file-type badge. */
export function fileExt(name: string): string {
  const ext = (name.split('.').pop() ?? '').toUpperCase();
  return ext === 'JPEG' ? 'JPG' : ext.slice(0, 4);
}

export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
