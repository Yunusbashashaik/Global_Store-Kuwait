import { localizedDesignText } from "@shared/websiteDesign.js";
import { useEffect, useId, useMemo } from "react";
import { INTRO_TIMINGS, normalizeWebsiteTheme } from "@shared/websiteTheme.js";

// Original vector artwork, sharp at any pixel density; only one small SVG animates.
// Each preset has a distinct geometric opening, all using the existing GlobalStore.com logo.
function IntroArt({ id }) {
  const uid=useId().replace(/[^a-zA-Z0-9_-]/g,"");
  const gradient="intro-g-"+uid;
  const stroke="url(#"+gradient+")";
  const ring=(r,extra={})=><circle key={r} cx="250" cy="250" r={r} {...extra}/>;
  let design;
  if(id==="liquid"){
    design=<><g className="intro-orbit" stroke={stroke} strokeWidth="2.5">
      {[115,146,177,208].map((r,i)=><ellipse key={r} cx="250" cy="250" rx={r} ry={r*.72} transform={`rotate(${i*33-35} 250 250)`} opacity={.95-i*.13}/>)}
      <path d="M48 272 C103 151 196 76 313 91 S479 237 434 330 S260 440 140 401 S25 334 48 272Z" strokeWidth="4" opacity=".65"/>
    </g><g className="intro-pulse" stroke={stroke} opacity=".65">{ring(118)}{ring(213,{strokeDasharray:"6 12"})}</g></>;
  }else if(id==="aurora"){
    design=<><g className="intro-ribbon" stroke={stroke} strokeWidth="3">
      {[0,1,2,3,4].map(i=><path key={i} opacity={.75-i*.09} d={`M${50-i*5} ${345+i*8} C${70+i*20} ${60-i*6}, ${230+i*14} ${25+i*8}, ${395+i*5} ${145+i*10} S465 409, 226 ${428+i*5}`}/>)}
    </g><g className="intro-orbit intro-orbit-slow" stroke={stroke} opacity=".55">{ring(148,{strokeDasharray:"50 10 110 20"})}{ring(202,{strokeDasharray:"20 14 80 45"})}</g></>;
  }else if(id==="prism"){
    design=<><g className="intro-orbit" stroke={stroke} strokeWidth="2">
      <polygon points="250,30 441,140 441,360 250,470 59,360 59,140" strokeWidth="3"/>
      <polygon points="250,68 408,159 408,341 250,432 92,341 92,159" opacity=".9"/>
      {[0,1,2,3,4,5].map(i=><path key={i} transform={`rotate(${i*60} 250 250)`} d="M250 30 L250 135 L408 159 L441 140 Z M250 68 L92 159 L250 135Z" fill="var(--intro-secondary)" fillOpacity=".055"/>)}
      <polygon points="250,103 377,176 377,324 250,397 123,324 123,176" strokeDasharray="11 6" opacity=".65"/>
    </g></>;
  }else if(id==="clay"){
    design=<><g className="intro-bloom" stroke={stroke} strokeWidth="2.5" opacity=".9">
      {[252,324,398].map((w,i)=><rect key={w} x={250-w/2} y={250-w/2} width={w} height={w} rx={65+i*20} transform={`rotate(${i*14-13} 250 250)`} fill="var(--intro-secondary)" fillOpacity={.13-i*.025}/>)}
    </g><g stroke={stroke} opacity=".55">{ring(124)}{ring(207,{strokeDasharray:"3 13"})}</g></>;
  }else if(id==="cosmic"){
    design=<><g className="intro-orbit" stroke={stroke} strokeWidth="2.3">
      {[14,62,115].map(a=><ellipse key={a} cx="250" cy="250" rx="224" ry="86" transform={`rotate(${a} 250 250)`} opacity=".75"/>)}
      {[0,1,2,3,4,5,6,7].map(i=><circle key={i} cx={250+Math.cos(i*.785)*215} cy={250+Math.sin(i*.785)*215} r={i%3===0?4:2} fill="var(--intro-primary)" stroke="none"/>)}
      {ring(206,{strokeDasharray:"1 14",opacity:".8"})}
    </g><g className="intro-pulse" stroke={stroke}>{ring(122)}{ring(158,{strokeDasharray:"20 12",opacity:".7"})}</g></>;
  }else if(id==="editorial"){
    design=<><g className="intro-bloom" stroke={stroke} strokeWidth="1.7">
      {ring(128)}{ring(179)}{ring(205,{strokeDasharray:"2 8"})}
      {[0,1,2,3].map(i=><path key={i} transform={`rotate(${i*90} 250 250)`} d="M250 22V65 M230 43H270 M250 435V478" opacity=".75"/>)}
      <rect x="105" y="105" width="290" height="290" rx="42" opacity=".35" transform="rotate(45 250 250)"/>
    </g></>;
  }else if(id==="jade"){
    design=<><g className="intro-orbit intro-orbit-slow" stroke={stroke} strokeWidth="2.4">
      {[0,1,2,3,4,5].map(i=><ellipse key={i} cx="250" cy="250" rx="205" ry="103" transform={`rotate(${i*30} 250 250)`} opacity={.75-i*.05}/>)}
      {ring(216,{strokeDasharray:"40 12 4 12"})}
    </g><g className="intro-pulse" stroke={stroke}>{ring(126)}{ring(172,{opacity:".55"})}</g></>;
  }else{
    design=<><g className="intro-orbit" stroke={stroke} strokeWidth="2.5">
      {ring(145,{strokeDasharray:"130 35 66 25",opacity:".9"})}
      {ring(184,{strokeDasharray:"50 145 180 70",opacity:".7"})}
      {ring(220,{strokeDasharray:"100 220 70 170",opacity:".45"})}
      <ellipse cx="250" cy="250" rx="205" ry="118" transform="rotate(-26 250 250)" opacity=".65"/>
    </g><g className="intro-pulse" stroke={stroke}>{ring(120)}{ring(165,{opacity:".4"})}</g></>;
  }
  return <svg className="intro-art" viewBox="0 0 500 500" fill="none" aria-hidden="true" focusable="false">
    <defs><linearGradient id={gradient} x1="0" x2="1" y1="0" y2="1">
      <stop stopColor="var(--intro-primary)"/><stop offset=".5" stopColor="var(--intro-secondary)"/><stop offset="1" stopColor="var(--intro-primary)" stopOpacity=".5"/>
    </linearGradient></defs>
    {design}
  </svg>;
}

export default function WebsiteEntrance({ active, onFinish, lang, theme, design }) {
  const value=normalizeWebsiteTheme(theme);
  const duration=design?.entrance?.duration||0;
  const timing=useMemo(()=>duration?{hold:Math.round(duration*.6),reveal:duration-Math.round(duration*.6)}:INTRO_TIMINGS[value.introSpeed],[duration,value.introSpeed]);
  useEffect(() => {
    if (!active) return;
    const dismiss = event => {
      if (event.type !== "keydown" || event.key === "Escape") onFinish();
    };
    // The logo overlay is never a loading gate: Escape, click, scroll or touch dismiss it.
    const timer = window.setTimeout(onFinish, timing.hold+timing.reveal+150);
    window.addEventListener("keydown", dismiss);
    window.addEventListener("wheel", dismiss, { passive: true });
    window.addEventListener("touchmove", dismiss, { passive: true });
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotion = () => { if (motion.matches) onFinish(); };
    motion.addEventListener("change", onMotion);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", dismiss);
      window.removeEventListener("wheel", dismiss);
      window.removeEventListener("touchmove", dismiss);
      motion.removeEventListener("change", onMotion);
    };
  }, [active, onFinish, timing]);
  if (!active) return null;
  return (
    <button type="button" className="website-entrance premium-entrance" data-intro-theme={value.theme} onClick={onFinish}
      aria-label={lang === "ar" ? "تخطي المقدمة" : "Skip website introduction"}
      onAnimationEnd={event => { if (event.target === event.currentTarget && (event.animationName === "kuwait-welcome-exit" || event.animationName.startsWith("design-intro-exit-"))) onFinish(); }}>
      <span className="intro-stage" aria-hidden="true">
        <IntroArt id={value.theme}/>
        <span className="website-entrance-copy">
          <span className="website-entrance-logo">
            <img src={design?.header?.logo || `${import.meta.env.BASE_URL}brand-logo.jpg`} alt="" width="300" height="300" fetchPriority="high" />
          </span>
          <strong>{localizedDesignText(design?.header,"name",lang,"GLOBAL STORE")}</strong>
          <small>PREMIUM DIGITAL ENTERTAINMENT · KUWAIT</small>
        </span>
      </span>
      <span className="intro-skip" aria-hidden="true">{lang==="ar"?"تخطي المقدمة":"Tap to skip intro"} <span>↗</span></span>
    </button>
  );
}
