// A single settings row saves all five choices atomically.
export const DEFAULT_SEASONAL = Object.freeze({
  enabled: false,
  season: "winter",
  speed: "normal",
  size: "small",
  density: "medium",
});

export const SEASONS = Object.freeze(["spring", "summer", "autumn", "winter"]);
export const SEASON_SPEEDS = Object.freeze(["slow", "normal", "fast"]);
export const SPEED_FACTORS = Object.freeze({ slow: 0.65, normal: 1, fast: 1.6 });
export const SEASON_SIZES = Object.freeze(["small", "medium", "large"]);
export const SIZE_FACTORS = Object.freeze({ small: 1, medium: 1.5, large: 2 });
export const SEASON_DENSITIES = Object.freeze(["low", "medium", "high"]);
export const DENSITY_FACTORS = Object.freeze({ low: 1, medium: 1.8, high: 2.7 });

export function seasonalParticleCount(baseCount, viewportWidth, density) {
  return Math.max(10, Math.round(baseCount * DENSITY_FACTORS[density] * Math.min(1, viewportWidth / 1000)));
}

export function winterSnowflakeCount(count) {
  return Math.round(count * 0.2);
}

export function isSeasonalSettings(value) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && typeof value.enabled === "boolean"
    && SEASONS.includes(value.season) && SEASON_SPEEDS.includes(value.speed)
    // Older database rows and exports may omit recent settings.
    && (value.size === undefined || SEASON_SIZES.includes(value.size))
    && (value.density === undefined || SEASON_DENSITIES.includes(value.density));
}

export function normalizeSeasonalSettings(value) {
  return isSeasonalSettings(value)
    ? { enabled: value.enabled, season: value.season, speed: value.speed, size: value.size ?? DEFAULT_SEASONAL.size, density: value.density ?? DEFAULT_SEASONAL.density }
    : { ...DEFAULT_SEASONAL };
}
