import { useId } from "react";
import { normalizeFooterTheme, isOriginalTheme } from "@shared/themeCustomization.js";
import "./theme-customization.css";

// Decorative rays live inside the footer; content never moves with the layer.
export default function FooterAtmosphere({ value }) {
  const theme = normalizeFooterTheme(value);
  const gradient = "oman-wave-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  if (isOriginalTheme("footerTheme", theme)) return null;
  const paths = [
    "M-100 155 Q130 35 350 155 T800 155 T1300 115",
    "M-100 195 Q160 100 400 190 T900 145 T1300 170",
    "M-100 174 Q130 70 380 170 T820 172 T1300 137",
    "M-100 217 Q170 120 420 207 T940 162 T1300 189",
    "M-100 132 Q130 15 350 130 T800 131 T1300 92",
    "M-100 235 Q180 135 450 225 T970 174 T1300 200",
  ];
  const count = { low: 2, medium: 4, high: 6 }[theme.density];
  return (
    <svg className="custom-footer-atmosphere" viewBox="0 0 1200 220" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={theme.primary}/><stop offset="1" stopColor={theme.secondary}/>
        </linearGradient>
      </defs>
      <g className="custom-footer-waves" stroke={`url(#${gradient})`} fill="none">
        {paths.slice(0,count).map((path,i)=><g key={path} className="custom-footer-wave-piece" style={{"--wave-phase": -i * 1.7+"s"}}>
          <path d={path} className="custom-footer-wave-glow" strokeWidth={i<2?14:6} opacity={i<2?.75:.34}/>
          <path d={path} strokeWidth={i<2?2.5:1.2} opacity={i<2?.95:.52}/>
        </g>)}
      </g>
      {(theme.theme==="galaxy"||theme.theme==="ocean") && <g className="custom-footer-particles" fill={theme.secondary}>
        {Array.from({length:count*6},(_,i)=><circle key={i} cx={(i*173+31)%1200} cy={(i*37+14)%220} r={i%4===0?2.5:1.2} style={{animationDelay: -i*.47+"s"}}/>)}
      </g>}
    </svg>
  );
}
