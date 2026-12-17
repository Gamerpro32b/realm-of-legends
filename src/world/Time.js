/**
 * TimeSystem — tracks in-game time of day.
 * Starts at 8 AM (morning), advances continuously.
 * Other systems (sky, sun, stars, weather) read `hour` to change visuals.
 */
export class TimeSystem {
  constructor(options = {}) {
    // How many real seconds = one in-game minute.
    // Default 1 → 24 real minutes = 1 in-game day.
    // For testing you can set this to 0.1 → 2.4 real minutes = full day.
    this.secondsPerMinute = options.secondsPerMinute ?? 1;

    // Starting hour (0–24) — 8 = 8 AM
    this.hour = options.startHour ?? 8;

    // Freeze time if true
    this.paused = false;
  }

  getHour() {
    return this.hour;
  }

  setHour(h) {
    this.hour = ((h % 24) + 24) % 24;
  }

  update(delta, _elapsed) {
    if (this.paused) return;

    // Safety: a browser tab left inactive can return a huge delta.
    // Clamp so the day never jumps unexpectedly.
    const safeDelta = Math.min(delta, 0.1);

    // Convert real seconds → in-game hours
    const gameMinutes = safeDelta / this.secondsPerMinute;
    const gameHours = gameMinutes / 60;

    this.hour += gameHours;
    if (this.hour >= 24) this.hour -= 24;
  }
}