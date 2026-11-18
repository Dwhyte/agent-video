/**
 * Starts a download without leaving the page. The URL must answer with
 * `Content-Disposition: attachment` (studio.getDownloadUrl signs it that way), so the browser
 * saves the file instead of navigating to it.
 */
export function downloadFile(url: string, filename?: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.rel = "noopener";

  // Only honoured for same-origin URLs (local storage); signed R2 URLs carry the name in the header.
  if (filename) {
    link.download = filename;
  }

  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/** Several files: browsers drop back-to-back download clicks, so space them out. */
export async function downloadFiles(files: { url: string; filename?: string }[], gapMs = 400): Promise<void> {
  for (const [index, file] of files.entries()) {
    if (index > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, gapMs));
    }

    downloadFile(file.url, file.filename);
  }
}
