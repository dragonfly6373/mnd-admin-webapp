// Hands a downloaded file to the browser (no dependency). The bytes come from an authenticated fetch (the bearer token
// cannot ride a plain link), so the file is saved from a short-lived object URL.

/** The file name from a `Content-Disposition` header (`filename="x.csv"`), or the fallback. */
export function fileNameFrom(headers, fallback) {
  const header = headers?.get?.('Content-Disposition') ?? '';
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(header);
  if (!match) return fallback;
  try {
    return decodeURIComponent(match[1]).replace(/[\\/]/g, '_');
  } catch {
    return fallback;
  }
}

/** Saves a Blob as a file named `name`. */
export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
