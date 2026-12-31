import { useEffect, useRef } from "react";
import brandLoopWebm from "../assets/gs-brand-loop.webm";
import brandLoopMp4 from "../assets/gs-brand-loop.mp4";
import brandPoster from "../assets/gs-brand-poster.jpg";
import { useSettings } from "../context/SettingsContext.jsx";
import { localizedDesignText } from "@shared/websiteDesign.js";
// Keep the original approved motion silent and looping. Do not decode off-screen
// logos or compete with native scrolling, and honor system reduced-motion settings.
function AnimatedBrandMark() {
  const videoRef = useRef(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = typeof IntersectionObserver !== "function";
    let disposed = false;

    const sync = () => {
      if (disposed) return;
      if (motion.matches || document.hidden || !visible ||
          document.documentElement.hasAttribute("data-ui-scrolling")) {
        video.pause();
        return;
      }
      video.muted = true;
      video.defaultMuted = true;
      // The poster remains visible if a browser blocks autoplay or cannot decode.
      const pending = video.play();
      pending?.catch(() => {});
    };

    const observer = typeof IntersectionObserver === "function"
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          sync();
        }, { threshold: 0.05 })
      : null;
    observer?.observe(video);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("gs:scrollstate", sync);
    sync();
    return () => {
      disposed = true;
      observer?.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("gs:scrollstate", sync);
      video.pause();
    };
  }, []);

  return <>
    <img className="brand-mark brand-mark-poster" src={brandPoster} alt="" />
    <video ref={videoRef} className="brand-mark brand-mark-video" poster={brandPoster}
      loop muted playsInline preload="none" aria-hidden="true" tabIndex={-1}
      onPlaying={event => { event.currentTarget.dataset.ready = "true"; }}
      onError={event => { delete event.currentTarget.dataset.ready; }}>
      <source src={brandLoopWebm} type="video/webm" />
      <source src={brandLoopMp4} type="video/mp4" />
    </video>
  </>;
}

export default function Logo({ className = "", showTagline = false, lang = typeof document !== "undefined" ? document.documentElement.lang : "en", headerLogo = false }) {
  const { settings } = useSettings();
  const designHeader = settings.websiteDesign?.overrides?.header;
  const customName = localizedDesignText(designHeader,"name",lang,"");
  return (
    <span className={`brand-logo ${className}`.trim()}>
      <span className="brand-mark-wrap" aria-hidden="true">
        {designHeader?.logo ? <img className="brand-mark" src={designHeader.logo} alt="" /> : <AnimatedBrandMark />}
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
