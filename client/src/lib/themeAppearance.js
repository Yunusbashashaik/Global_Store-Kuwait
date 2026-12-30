import { CARD_THEMES, DEFAULT_CARD_THEME, normalizeCardTheme, normalizeFooterTheme, isOriginalTheme } from "@shared/themeCustomization.js";

const geometry = new Set(["layout","sizeMode","width","height"]);
export function hasCardVisualOverrides(value) {
  const theme = normalizeCardTheme(value);
  return Object.keys(DEFAULT_CARD_THEME).some(key => !geometry.has(key) && theme[key] !== DEFAULT_CARD_THEME[key]);
}
export function cardAppearance(value) {
  const theme = normalizeCardTheme(value);
  const palette = CARD_THEMES.find(item => item.id === theme.theme).colors;
  const changed = hasCardVisualOverrides(theme);
  const accent = theme.color === "theme" ? theme.colorValue : "var(--brand)";
  const p1 = theme.theme === "original" ? accent : palette[0];
  const p2 = theme.theme === "original" ? accent : palette[1];
  return {
    "data-card-custom": String(changed), "data-card-theme": theme.theme,
    "data-card-layout": theme.layout, "data-card-size": theme.sizeMode,
    "data-card-motion": String(theme.animation), "data-card-glow": String(theme.glow),
    "data-card-hover": String(theme.hover), "data-card-button": theme.button,
    style: {
      "--custom-card-width": theme.width + "px", "--custom-card-height": theme.height + "px",
      "--theme-card-accent": accent, "--theme-card-primary": p1, "--theme-card-secondary": p2,
      "--theme-card-duration": { slow: "24s", normal: "13s", fast: "6s" }[theme.speed],
      "--theme-card-intensity": Math.min(1, theme.intensity / 100) * (0.35 + theme.brightness / 150),
      "--theme-card-brightness": Math.round(8 + theme.brightness * 0.33) + "%",
      "--theme-card-blur": theme.blur + "px",
      "--theme-card-glow": theme.glowStrength / 100,
      "--theme-card-glow-radius": 3 + theme.glowStrength * 0.22 + "px",
      "--theme-card-transparency": (100-theme.transparency) / 500,
      // A higher glass transparency means less material covering the wallpaper.
      "--theme-card-material": Math.max(12, Math.round(60 - theme.transparency * .68)) + "%",
      "--theme-card-sheen-strength": Math.round(6 + theme.brightness * .12) + "%",
    },
  };
}
export function cardGridAppearance(value) {
  const theme = normalizeCardTheme(value);
  return {
    "data-card-layout": theme.layout, "data-card-size": theme.sizeMode,
    style: { "--custom-card-width": theme.width + "px", "--custom-card-height": theme.height + "px" },
  };
}
export function footerAppearance(value) {
  const theme = normalizeFooterTheme(value);
  return {
    "data-footer-custom": String(!isOriginalTheme("footerTheme", theme)),
    "data-footer-theme": theme.theme, "data-footer-motion": String(theme.animation),
    "data-footer-density": theme.density, "data-footer-developer": String(theme.developer),
    style: {
      "--footer-theme-primary": theme.primary, "--footer-theme-secondary": theme.secondary,
      "--footer-theme-duration": { slow: "22s", normal: "11s", fast: "6s" }[theme.speed],
      "--footer-theme-intensity": theme.intensity / 100,
      "--footer-theme-glow": theme.glow / 10 + "px",
      "--footer-theme-brightness": 8 + theme.brightness * 0.36 + "%",
      "--footer-theme-size": { small: .76, medium: 1, large: 1.25 }[theme.size],
    },
  };
}
