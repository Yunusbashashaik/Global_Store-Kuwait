import { useSettings } from "../context/SettingsContext.jsx";
import { localizedDesignText } from "@shared/websiteDesign.js";
export default function Logo({ className = "", showTagline = false, lang = typeof document !== "undefined" ? document.documentElement.lang : "en", headerLogo = false }) {
  const { settings } = useSettings();
  const designHeader = settings.websiteDesign?.overrides?.header;
  const customName = localizedDesignText(designHeader,"name",lang,"");
  const src = `${import.meta.env.BASE_URL}brand-logo.jpg`;
  return (
    <span className={`brand-logo ${className}`.trim()}>
      <span className="brand-mark-wrap" aria-hidden="true">
        <img className="brand-mark" src={designHeader?.logo || src} alt="" />
      </span>
      {!(headerLogo && designHeader?.brandName==="hide") && <span className="brand-text">
        <span className="brand-wordmark">{customName || <>
          GLOBAL <span>STORE</span></>}
        </span>
        {showTagline ? (
          <span className="brand-tagline">Premium Subscriptions, Global Access.</span>
        ) : null}
      </span>}
    </span>
  );
}
