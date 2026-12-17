const DB_NAME = 'meei_cover_media_db_v1';
const STORE_NAME = 'cover_blobs';

export const ACTIVE_COVER_VIDEO_BLOB_URLS = new Set<string>();
export const COVER_SLOTS_SYNC_EVENT = 'meei-cover-slots-sync';
export const ACTIVE_COVER_IDX_STORAGE_KEY = 'meei_profile_active_cover_idx_v1';

function openCoverDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
  });
}

export async function saveCoverBlobToIdb(slotId: string, blob: Blob): Promise<void> {
  try {
    const db = await openCoverDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to save cover media'));
    });
    db.close();
  } catch {
    // Fallback gracefully to in-session blob URL only
  }
}

export async function loadCoverBlobFromIdb(slotId: string): Promise<Blob | null> {
  try {
    const db = await openCoverDb();
    const result = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(slotId);
      req.onsuccess = () => {
        const val = req.result;
        resolve(val instanceof Blob ? val : null);
      };
      req.onerror = () => reject(req.error || new Error('Failed to load cover media'));
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function deleteCoverBlobFromIdb(slotId: string): Promise<void> {
  try {
    const db = await openCoverDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // Ignore cleanup errors
  }
}
