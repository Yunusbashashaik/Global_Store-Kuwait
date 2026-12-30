import { normalizeWebsiteDesign, publicWebsiteDesign } from "@shared/websiteDesign.js";
import { applyWebsiteDesign } from "../lib/websiteDesignRuntime.js";
import { readAdvancedPreviewMessage } from "../lib/websiteDesignPreview.js";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { normalizeWebsiteTheme } from "@shared/websiteTheme.js";
import { applyWebsiteTheme, initialWebsiteTheme, websiteThemePreview } from "../lib/websiteThemeRuntime.js";
import { DEFAULT_SETTINGS } from "../data/defaultSettings.js";
import { cachedPublicSettings, fetchPublicSettings } from "../lib/adminApi.js";

function initialWebsiteDesign(){
  try{const raw=document.getElementById("initial-website-design")?.textContent;return raw?publicWebsiteDesign(JSON.parse(raw)):null;}catch{return null;}
}

const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  refreshSettings: async () => {},
});

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(
    () => {
      const cached=cachedPublicSettings() || DEFAULT_SETTINGS;
      return {...cached, websiteTheme:initialWebsiteTheme() || normalizeWebsiteTheme(cached.websiteTheme),websiteDesign:initialWebsiteDesign()||publicWebsiteDesign(cached.websiteDesign)};
    },
  );

  const [previewDesign,setPreviewDesign]=useState(()=>websiteThemePreview?.design||null);
  useEffect(()=>{
    if(!websiteThemePreview?.designId)return;
    const listener=event=>{const next=readAdvancedPreviewMessage(event,websiteThemePreview.designId);if(next)setPreviewDesign(next);};
    window.addEventListener("message",listener);return()=>window.removeEventListener("message",listener);
  },[]);
  const revision = useRef(0);
  const refreshSettings = useCallback(async () => {
    const request = ++revision.current;
    try {
      const next = await fetchPublicSettings();
      if (next && request === revision.current) setSettings(next);
    } catch {
      /* keep last known settings */
    }
  }, []);

  useEffect(() => {
    refreshSettings();
    const onUpdate = (event) => {
      if (event.detail) {
        // Apply the saved season immediately, even over an open admin dialog.
        revision.current++;
        setSettings(event.detail);
      } else {
        refreshSettings();
      }
    };
    const poll = () => {
      if (!document.hidden) refreshSettings();
    };
    const interval = window.setInterval(poll, 30000);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("gs:settings-updated", onUpdate);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("gs:settings-updated", onUpdate);
    };
  }, [refreshSettings]);

  const effectiveSettings=useMemo(()=>{
    const current={...DEFAULT_SETTINGS,...settings,websiteTheme:websiteThemePreview?.value || normalizeWebsiteTheme(settings.websiteTheme),websiteDesign:normalizeWebsiteDesign(settings.websiteDesign)};
    if(!previewDesign)return current;
    const {overrides,...designSettings}=previewDesign;
    return {...current,...designSettings,websiteDesign:{...publicWebsiteDesign(current.websiteDesign),overrides}};
  },[settings,previewDesign]);
  useLayoutEffect(()=>{
    applyWebsiteTheme(effectiveSettings.websiteTheme);
    applyWebsiteDesign(effectiveSettings.websiteDesign.overrides,{preview:Boolean(websiteThemePreview)});
  },[effectiveSettings.websiteTheme,effectiveSettings.websiteDesign]);
  const value = useMemo(
    () => ({ settings:effectiveSettings, refreshSettings }),
    [effectiveSettings, refreshSettings],
  );

  return (
    <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
