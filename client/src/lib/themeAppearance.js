import { CARD_THEMES, DEFAULT_CARD_THEME, normalizeCardTheme, normalizeFooterTheme, isOriginalTheme, isCardMaterialField } from "@shared/themeCustomization.js";

export function hasCardVisualOverrides(value) {
  const theme = normalizeCardTheme(value);
  return Object.keys(DEFAULT_CARD_THEME).some(key => isCardMaterialField(key) && theme[key] !== DEFAULT_CARD_THEME[key]);
}
const advancedPixelFields = {
  cardRadius:"--manual-card-radius", cardBorderWidth:"--manual-card-border", cardPadding:"--manual-card-padding",
  imageSize:"--manual-image-size", imageRadius:"--manual-image-radius",
  titleSize:"--manual-title-size", descriptionSize:"--manual-description-size", priceSize:"--manual-price-size",
  buttonRadius:"--manual-button-radius", buttonHeight:"--manual-button-height", buttonFontSize:"--manual-button-font",
  badgeRadius:"--manual-badge-radius", badgeFontSize:"--manual-badge-font",
};
function contrastText(color) {
  const rgb = [1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255)
    .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179 ? "#101722" : "#ffffff";
}
function advancedCardStyle(theme) {
  return {
    ...Object.fromEntries(Object.entries(advancedPixelFields).filter(([key])=>theme[key]>0).map(([key,css])=>[css,theme[key]+"px"])),
    ...(theme.cardShadowStrength?{"--manual-card-shadow":theme.cardShadowStrength/100}:{}),
    ...(theme.imageBackgroundOpacity?{"--manual-image-bg":theme.imageBackgroundOpacity+"%"}:{}),
    ...(theme.imageFit!=="theme"?{"--manual-image-fit":theme.imageFit}:{}),
    ...(theme.textAlign!=="theme"?{"--manual-text-align":theme.textAlign}:{}),
    ...(theme.textColorMode==="custom"?{"--manual-text-color":theme.textColor}:{}),
    ...(theme.priceColorMode==="custom"?{"--manual-price-color":theme.priceColor}:{}),
    ...(theme.buttonColorMode==="custom"?{"--manual-button-color":theme.buttonColor,"--manual-button-foreground":contrastText(theme.buttonColor)}:{}),
  };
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
    "data-card-glow-style": theme.glowStyle, "data-card-glow-color-mode": theme.glowColorMode,
    "data-card-hover": String(theme.hover), "data-card-button": theme.button, "data-card-color": theme.color,
    "data-card-padding-custom":String(theme.cardPadding>0), "data-card-shadow-custom":String(theme.cardShadowStrength>0),
    "data-card-image-size-custom":String(theme.imageSize>0), "data-card-image-radius-custom":String(theme.imageRadius>0),
    "data-card-image-fit":theme.imageFit, "data-card-image-bg-custom":String(theme.imageBackgroundOpacity>0),
    "data-card-text-align":theme.textAlign, "data-card-title-custom":String(theme.titleSize>0),
    "data-card-description-custom":String(theme.descriptionSize>0), "data-card-price-custom":String(theme.priceSize>0),
    "data-card-text-color-mode":theme.textColorMode, "data-card-price-color-mode":theme.priceColorMode,
    "data-card-button-radius-custom":String(theme.buttonRadius>0), "data-card-button-height-custom":String(theme.buttonHeight>0),
    "data-card-button-font-custom":String(theme.buttonFontSize>0), "data-card-button-color-mode":theme.buttonColorMode,
    "data-card-badge-radius-custom":String(theme.badgeRadius>0), "data-card-badge-font-custom":String(theme.badgeFontSize>0),
    style: {
      "--custom-card-width": theme.width + "px", "--custom-card-height": theme.height + "px",
      "--theme-card-accent": accent, "--theme-card-primary": p1, "--theme-card-secondary": p2,
      "--theme-card-duration": { slow: "24s", normal: "13s", fast: "6s" }[theme.speed],
      "--theme-card-intensity": Math.min(1, theme.intensity / 100) * (0.35 + theme.brightness / 150),
      "--theme-card-brightness": Math.round(8 + theme.brightness * 0.33) + "%",
      "--theme-card-blur": theme.blur + "px",
      "--theme-card-glow": theme.glowStrength / 100,
      "--card-glow-color": theme.glowColor,
      "--card-glow-color-2": theme.glowColor2,
      "--card-glow-color-3": theme.glowColor3,
      "--card-glow-duration": { slow: "12s", normal: "7s", fast: "3.6s" }[theme.glowSpeed],
      "--theme-card-glow-radius": 3 + theme.glowStrength * 0.22 + "px",
      "--theme-card-transparency": (100-theme.transparency) / 500,
      // A higher glass transparency means less material covering the abstract backdrop.
      "--theme-card-material": Math.max(12, Math.round(60 - theme.transparency * .68)) + "%",
      "--theme-card-sheen-strength": Math.round(6 + theme.brightness * .12) + "%",
      ...advancedCardStyle(theme),
    },
  };
}
export function cardGridAppearance(value) {
  const theme = normalizeCardTheme(value);
  return {
    "data-card-layout": theme.layout, "data-card-size": theme.sizeMode,
    "data-card-gap-x-custom":String(theme.cardGapX>0), "data-card-gap-y-custom":String(theme.cardGapY>0),
    style: { "--custom-card-width": theme.width + "px", "--custom-card-height": theme.height + "px",
      ...(theme.cardGapX?{"--manual-card-gap-x":theme.cardGapX+"px"}:{}),
      ...(theme.cardGapY?{"--manual-card-gap-y":theme.cardGapY+"px"}:{}),
    },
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
