import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/**
 * AssetManager — downloads GLB/GLTF assets once and caches in IndexedDB.
 * Supports Meshopt-compressed assets via meshopt_decoder.
 */
export class AssetManager {
  constructor() {
    this.dbName = 'rol-asset-cache';
    this.storeName = 'assets';
    this.db = null;
    this._dbPromise = null;
    this._pendingLoads = new Map();
    this.loader = new GLTFLoader();
    this.loader.setMeshoptDecoder(MeshoptDecoder);   // ← enables meshopt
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
        console.error('[AssetManager] IndexedDB open failed:', event);
        reject(event);
      };
    });
    return this._dbPromise;
  }

  async _readCache(key) {
    try {
      const db = await this._openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readonly');
        const req = tx.objectStore(this.storeName).get(key);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn('[AssetManager] Cache read failed for', key, err);
      return null;
    }
  }

  async _writeCache(key, buffer) {
    try {
      const db = await this._openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readwrite');
        tx.objectStore(this.storeName).put(buffer, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.warn('[AssetManager] Cache write failed for', key, err);
    }
  }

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

  async listCache() {
    try {
      const db = await this._openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(this.storeName, 'readonly');
        const req = tx.objectStore(this.storeName).getAllKeys();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      return [];
    }
  }

  _basePath(url) {
    const idx = url.lastIndexOf('/');
    return idx >= 0 ? url.slice(0, idx + 1) : './';
  }

  async load(url) {
    if (this._pendingLoads.has(url)) {
      return this._pendingLoads.get(url);
    }
    const promise = this._doLoad(url);
    this._pendingLoads.set(url, promise);
    try {
      return await promise;
    } finally {
      this._pendingLoads.delete(url);
    }
  }

  async _doLoad(url) {
    const basePath = this._basePath(url);
    const cached = await this._readCache(url);

    if (cached) {
      try {
        const gltf = await new Promise((resolve, reject) => {
          this.loader.parse(cached, basePath, resolve, reject);
        });
        console.log('[AssetManager] CACHE HIT:', url);
        return gltf;
      } catch (err) {
        console.warn('[AssetManager] Cached parse failed, re-downloading:', url, err);
      }
    }

    console.log('[AssetManager] CACHE MISS:', url);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
    const buffer = await res.arrayBuffer();

    const gltf = await new Promise((resolve, reject) => {
      this.loader.parse(buffer, basePath, resolve, reject);
    });

    this._writeCache(url, buffer).catch((e) => {
      console.warn('[AssetManager] Failed to cache', url, e);
    });

    return gltf;
  }
}

export const assetManager = new AssetManager();