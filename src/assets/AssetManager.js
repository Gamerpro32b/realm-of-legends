import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * AssetManager — downloads GLB/GLTF assets once and caches them in IndexedDB.
 * Subsequent loads read from the cache — no re-download, works offline.
 *
 * Usage:
 *   const gltf = await assetManager.load('models/TwistedTree_1.gltf');
 *   // returns the same object as GLTFLoader.loadAsync(path) would
 */
export class AssetManager {
  constructor() {
    this.dbName = 'rol-asset-cache';
    this.storeName = 'assets';
    this.db = null;
    this._dbPromise = null;
    this._pendingLoads = new Map();  // dedupe concurrent loads of the same asset
    this.loader = new GLTFLoader();
  }

  /**
   * Open (or create) the IndexedDB database.
   * Returns a Promise that resolves to the DB handle.
   */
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
        console.error('[AssetManager] IndexedDB open failed:', event);
        reject(event);
      };
    });

    return this._dbPromise;
  }

  /**
   * Read a key from IndexedDB. Returns ArrayBuffer or null.
   */
  async _readCache(key) {
    try {
      const db = await this._openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readonly');
        const store = tx.objectStore(this.storeName);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn('[AssetManager] Cache read failed for', key, err);
      return null;
    }
  }

  /**
   * Write an ArrayBuffer to IndexedDB.
   */
  async _writeCache(key, buffer) {
    try {
      const db = await this._openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readwrite');
        const store = tx.objectStore(this.storeName);
        store.put(buffer, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.warn('[AssetManager] Cache write failed for', key, err);
    }
  }

  /**
   * Clear the entire cache (useful during development if you want a fresh load).
   */
  async clearCache() {
    try {
      const db = await this._openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readwrite');
        tx.objectStore(this.storeName).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      console.log('[AssetManager] Cache cleared.');
    } catch (err) {
      console.warn('[AssetManager] Clear cache failed:', err);
    }
  }

  /**
   * List all cached keys (for debugging).
   */
  async listCache() {
    try {
      const db = await this._openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readonly');
        const store = tx.objectStore(this.storeName);
        const req = store.getAllKeys();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      return [];
    }
  }

  /**
   * Load a GLTF/GLB — from cache if available, otherwise fetch + cache.
   * Returns a Promise that resolves to the parsed gltf object (same shape as GLTFLoader.loadAsync).
   */
  async load(url) {
    // If a load is already in progress for this URL, share it
    if (this._pendingLoads.has(url)) {
      return this._pendingLoads.get(url);
    }

    const promise = this._doLoad(url);
    this._pendingLoads.set(url, promise);

    try {
      const result = await promise;
      return result;
    } finally {
      this._pendingLoads.delete(url);
    }
  }

  async _doLoad(url) {
    // 1. Try cache first
    const cached = await this._readCache(url);

    if (cached) {
      // We have the bytes — parse into GLTF
      try {
        const gltf = await new Promise((resolve, reject) => {
          this.loader.parse(cached, '', resolve, reject);
        });
        console.log('[AssetManager] CACHE HIT:', url);
        return gltf;
      } catch (err) {
        console.warn('[AssetManager] Cached asset parse failed, re-downloading:', url, err);
        // Fall through to network fetch
      }
    }

    // 2. Cache miss — fetch from server
    console.log('[AssetManager] CACHE MISS:', url);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);

    const buffer = await res.arrayBuffer();

    // 3. Parse into GLTF
    const gltf = await new Promise((resolve, reject) => {
      this.loader.parse(buffer, '', resolve, reject);
    });

    // 4. Store in cache (fire-and-forget — don't block the load)
    this._writeCache(url, buffer).catch((e) => {
      console.warn('[AssetManager] Failed to cache', url, e);
    });

    return gltf;
  }
}

// Singleton — the whole game shares one AssetManager
export const assetManager = new AssetManager();