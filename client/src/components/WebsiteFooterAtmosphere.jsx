import { useId } from "react";
import "./website-footer-atmosphere.css";

// One lightweight SVG scene per full-site theme. Shapes animate as groups, behind
// contact details and links. The independent Footer Animation screen is untouched.
export default function WebsiteFooterAtmosphere({ scene }) {
  const id = "footer-scene-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const a = "var(--t-a)", b = "var(--t-b)";
  const ribbon = "url(#" + id + ")";
  const smallStars = Array.from({length: 28}, (_, i) => ({
    x: (i * 191 + 23) % 1200, y: (i * 61 + 27) % 240, r: i % 6 === 0 ? 3 : 1.3
  }));
  return <svg className="website-footer-atmosphere" data-footer-scene={scene}
      viewBox="0 0 1200 240" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor={a}/><stop offset=".52" stopColor={b}/><stop offset="1" stopColor={a}/>
      </linearGradient>
    </defs>
    {scene === "liquid" && <>
      <g className="footer-scene-flow" fill="none" stroke={ribbon}>
        {Array.from({length:5},(_,i)=><path key={i} d={`M-120 ${125+i*19} C120 ${30+i*15} 260 ${270-i*10} 500 ${140+i*12} S850 ${45+i*18} 1050 ${160-i*9} T1320 ${120+i*18}`} strokeWidth={i===0?17:2.7} opacity={i===0?.24:.78}/>)}
      </g>
      <g className="footer-scene-liquid-bubbles" fill="none" stroke={a} strokeWidth="2" opacity=".52">
        <circle cx="122" cy="179" r="14"/><circle cx="229" cy="205" r="7"/><circle cx="1030" cy="158" r="12"/><circle cx="1132" cy="205" r="22"/>
      </g>
    </>}
    {scene === "aurora" && <>
      <g className="footer-scene-aurora" fill={ribbon}>
        <path d="M-120 185 C160 -60 320 170 550 80 S920 -20 1320 135 L1320 195 C940 30 790 120 550 136 S170 20 -120 238Z" opacity=".40"/>
        <path d="M-100 215 C230 15 390 220 680 104 S950 65 1300 160 L1300 188 C940 92 820 105 680 149 S270 47 -100 240Z" opacity=".24"/>
      </g>
      <g className="footer-scene-fine" stroke={a} strokeWidth="2.7" fill="none" opacity=".72"><path d="M-100 210 C180 12 330 205 600 115 S960 22 1300 155"/></g>
    </>}
    {scene === "prism" && <g className="footer-scene-prism" stroke={ribbon} strokeWidth="2.5">
      {Array.from({length:8},(_,i)=>{
        const x=i*180-100;return <g key={i} opacity={.42+(i%3)*.16}>
          <polygon points={`${x},240 ${x+80},${i%2?32:96} ${x+190},240`} fill={i%2?a:b} fillOpacity=".12"/>
          <path d={`M${x+80} ${i%2?32:96} L${x+125} 240 L${x+190} 240`} fill="none"/>
        </g>;
      })}
    </g>}
    {scene === "clay" && <>
      <g className="footer-scene-clay" fill={ribbon} opacity=".32">
        <rect x="-85" y="155" width="380" height="145" rx="72"/><rect x="290" y="185" width="345" height="130" rx="65"/>
        <rect x="690" y="172" width="350" height="145" rx="72"/><rect x="1020" y="124" width="290" height="165" rx="82"/>
      </g>
      <g className="footer-scene-clay-float" fill={b} opacity=".45"><circle cx="96" cy="140" r="24"/><circle cx="1140" cy="90" r="40"/><circle cx="900" cy="195" r="17"/></g>
    </>}
    {scene === "cosmic" && <>
      <g className="footer-scene-stars" fill={b}>{smallStars.map((s,i)=><circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={i%3===0?.88:.42}/>)}</g>
      <g className="footer-scene-orbit" stroke={ribbon} fill="none" opacity=".73">
        <ellipse cx="920" cy="192" rx="300" ry="71" transform="rotate(-10 920 192)" strokeWidth="2.8"/>
        <ellipse cx="282" cy="215" rx="275" ry="57" transform="rotate(8 282 215)" strokeWidth="1.9"/>
        <circle cx="1160" cy="120" r="6" fill={b}/><circle cx="95" cy="172" r="4" fill={a}/>
      </g>
    </>}
    {scene === "editorial" && <>
      <g className="footer-scene-arches" stroke={ribbon} strokeWidth="2.2" fill="none" opacity=".52">
        {Array.from({length:6},(_,i)=><path key={i} d={`M${-30+i*20} 250 V${128+i*7} A${150-i*15} ${90-i*8} 0 0 1 ${270-i*10} ${128+i*7} V250 M${930+i*12} 250 V${115+i*8} A${160-i*15} ${90-i*8} 0 0 1 ${1250-i*18} ${115+i*8} V250`}/>)}
        <path d="M0 219 H1200" strokeWidth="1.5"/>
      </g>
      <g className="footer-scene-editorial-shine" fill={ribbon} opacity=".16"><path d="M90 240 L450 0 H570 L220 240Z"/></g>
    </>}
    {scene === "jade" && <>
      <g className="footer-scene-jade" fill={ribbon} opacity=".42">
        <path d="M-100 250 C100 44 300 148 445 233 C250 270 100 265 -100 250Z"/>
        <path d="M460 250 C730 14 980 186 1320 40 L1320 250Z"/>
        <path d="M-100 255 C240 120 500 260 760 185 S1010 120 1330 220 L1330 260Z" opacity=".65"/>
      </g>
      <g className="footer-scene-jade-edge" stroke={a} strokeWidth="2.8" fill="none" opacity=".7"><path d="M-100 225 C150 95 390 260 640 197 S960 5 1300 130"/><path d="M600 248 Q950 40 1300 125"/></g>
    </>}
  </svg>;
}
