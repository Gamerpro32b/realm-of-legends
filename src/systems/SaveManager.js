/**
 * SaveManager — persistent save/load using IndexedDB.
 * Saves player position, current zone, weather state, and time.
 * No external libraries.
 */
export class SaveManager {
  constructor() {
    this.dbName = 'rol-save-data';
    this.storeName = 'saves';
    this.key = 'default_slot';
    this.db = null;
    this._dbPromise = null;
  }

  _openDB() {
    if (this._dbPromise) return this._dbPromise;
    this._dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(this.dbName, 1);
      req.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName);
        }
      };
      req.onsuccess = (event) => {
        this.db = event.target.result;
        resolve(this.db);
      };
      req.onerror = (event) => {
        console.error('[SaveManager] DB open failed:', event);
        reject(event);
      };
    });
    return this._dbPromise;
  }

  async save(data) {
    try {
      const db = await this._openDB();
      const payload = { ...data, savedAt: Date.now(), version: 1 };
      await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readwrite');
        tx.objectStore(this.storeName).put(payload, this.key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      console.log('[SaveManager] Saved:', payload);
      return true;
    } catch (err) {
      console.warn('[SaveManager] Save failed:', err);
      return false;
    }
  }

  async load() {
    try {
      const db = await this._openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readonly');
        const req = tx.objectStore(this.storeName).get(this.key);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn('[SaveManager] Load failed:', err);
      return null;
    }
  }

  async clear() {
    try {
      const db = await this._openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readwrite');
        tx.objectStore(this.storeName).delete(this.key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      console.log('[SaveManager] Save cleared.');
    } catch (err) {
      console.warn('[SaveManager] Clear failed:', err);
    }
  }
}