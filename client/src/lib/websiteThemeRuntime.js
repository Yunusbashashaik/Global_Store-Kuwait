import { readAdvancedPreview } from "./websiteDesignPreview.js";
import { INTRO_TIMINGS, isWebsiteTheme, normalizeWebsiteTheme } from "@shared/websiteTheme.js";

// A draft URL is honored only inside our same-origin admin preview iframe.
// It never becomes a saved public setting; the parent site's state is unchanged.
function getPreview() {
  try {
    if (window.parent === window || window.parent.location.origin !== location.origin) return null;
    const params = new URLSearchParams(location.search);
    const value = JSON.parse(params.get("websiteThemePreview") || "null");
    const advanced=readAdvancedPreview(params);
    const screen=["storefront","login","about","complaint"].includes(params.get("previewScreen"))?params.get("previewScreen"):"storefront";
    return advanced ? {value:advanced.value.websiteTheme,design:advanced.value,designId:advanced.id,screen,intro:params.get("replayIntro")==="1"} :
      isWebsiteTheme(value) ? {value:normalizeWebsiteTheme(value),intro:params.get("replayIntro")==="1",screen:"storefront"} : null;
  } catch { return null; }
}
export const websiteThemePreview = getPreview();

export function initialWebsiteTheme() {
  try {
    const value=JSON.parse(document.getElementById("initial-website-theme")?.textContent || "null");
    return isWebsiteTheme(value) ? normalizeWebsiteTheme(value) : null;
  } catch { return null; }
}
export function applyWebsiteTheme(value) {
  const theme=normalizeWebsiteTheme(value);
  const root=document.documentElement;
  if(theme.theme==="original")delete root.dataset.websiteTheme;
  else root.dataset.websiteTheme=theme.theme;
  root.dataset.websiteCardOverride=String(theme.cardOverride);
  root.dataset.websiteFooterOverride=String(theme.footerOverride);
  if(websiteThemePreview)root.dataset.websiteThemePreview="true";
  else delete root.dataset.websiteThemePreview;
  for(const [key,color] of [["--website-primary",theme.primaryColor],["--website-secondary",theme.secondaryColor]]){
    if(color&&theme.theme!=="original")root.style.setProperty(key,color);
    else root.style.removeProperty(key);
  }
  root.toggleAttribute("data-website-custom-colors",theme.theme!=="original"&&Boolean(theme.primaryColor||theme.secondaryColor));
  const timing=INTRO_TIMINGS[theme.introSpeed];
  root.style.setProperty("--intro-hold",timing.hold+"ms");
  root.style.setProperty("--intro-reveal",timing.reveal+"ms");
}
