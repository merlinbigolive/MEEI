export async function downloadCompleteSourceZip(
  onStatus?: (msg: string) => void
): Promise<boolean> {
  onStatus?.('Preparing complete source code ZIP...');
  try {
    const res = await fetch(`/meei_complete_source_code.zip?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/zip, application/octet-stream',
      },
    });

    if (!res.ok) {
      onStatus?.(`Download failed (HTTP ${res.status}). Please retry.`);
      return false;
    }

    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    // Verify authentic PK ZIP header (0x50 0x4B) so HTML is never saved as .zip
    if (bytes.length < 100 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
      onStatus?.(
        'Server returned an HTML response instead of the ZIP binary. Reload app once and click Source ZIP again.'
      );
      return false;
    }

    const blob = new Blob([buf], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'meei-complete-source-code.zip';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1500);

    const mb = (bytes.length / (1024 * 1024)).toFixed(1);
    onStatus?.(`Downloading MEEi source code ZIP (${mb} MB)...`);
    return true;
  } catch (err) {
    onStatus?.(
      err instanceof Error ? `ZIP download error: ${err.message}` : 'Unable to download source ZIP'
    );
    return false;
  }
}
