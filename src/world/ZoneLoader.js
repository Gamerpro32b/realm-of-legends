/**
 * ZoneLoader — loads a zone's zone.json from public/assets/zones/<id>/zone.json.
 */
export class ZoneLoader {
  constructor(basePath = '/assets/zones') {
    this.basePath = basePath;
    this._cache = new Map();
  }

  async loadZone(zoneId) {
    if (this._cache.has(zoneId)) {
      return this._cache.get(zoneId);
    }
    const url = `${this.basePath}/${zoneId}/zone.json`;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const json = await res.json();
      this._cache.set(zoneId, json);
      console.log('[ZoneLoader] Loaded zone.json:', zoneId);
      return json;
    } catch (err) {
      console.error('[ZoneLoader] Failed to load', url, err);
      return null;
    }
  }
}
