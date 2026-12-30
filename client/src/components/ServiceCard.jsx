import { localizedDesignText } from "@shared/websiteDesign.js";
import { useEffect, useId, useState } from "react";
import "./subscription-glass.css";
import "./theme-customization.css";
import { useSettings } from "../context/SettingsContext.jsx";
import { normalizeCardTheme } from "@shared/themeCustomization.js";
import { cardAppearance } from "../lib/themeAppearance.js";
import ServiceIcon from "./ServiceIcon.jsx";
import OfferBadge from "./OfferBadge.jsx";
import { isOutOfStock } from "../data/catalog.js";
import { isActiveOffer, isExpiredOffer } from "@shared/offers.js";


// Decorative SVG geometry, no external assets or catalog changes.
function CardAtmosphere({ service }) {
  const key = (service.nameEn || service.id || "").toLowerCase();
  const kind = /netflix/.test(key) ? "film" : /prime/.test(key) ? "wave" : /disney/.test(key) ? "stars" : /spotify|music/.test(key) ? "equalizer" : /youtube/.test(key) ? "play" : /chatgpt|gemini|grok| ai/.test(key) ? "network" : /canva|design/.test(key) ? "ribbon" : /vpn/.test(key) ? "shield" : /crunchyroll/.test(key) ? "energy" : /capcut/.test(key) ? "streak" : "orbit";
  const seed = [...String(service.id || key)].reduce((a,c)=> (a*31+c.charCodeAt(0))>>>0, 0);
  return <svg className={"card-atmosphere atmosphere-"+kind} style={{"--phase": -(seed%90)/10+"s"}} viewBox="0 0 160 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <g className="atmosphere-motion" fill="none" stroke="currentColor" strokeWidth="1.6">
      {kind==="film" ? <g transform="rotate(-24 110 110)"><rect x="75" y="30" width="55" height="160" rx="5"/>{Array.from({length:8},(_,i)=><g key={i}><rect x="79" y={35+i*19} width="6" height="9"/><rect x="120" y={35+i*19} width="6" height="9"/><rect x="90" y={35+i*19} width="25" height="15"/></g>)}</g> :
      kind==="equalizer" ? Array.from({length:12},(_,i)=><rect className="atmosphere-bar" key={i} x={12+i*12} y={155-(i*17%75)} width="7" height={30+i*17%75} rx="2" fill="currentColor" style={{animationDelay: -i*.31+"s"}}/>) :
      kind==="play" ? [0,1,2].map(i=><g key={i} transform={`translate(${65+i*24} ${45+i*45}) rotate(-12)`}><rect width="43" height="30" rx="7"/><path d="M17 7 L31 15 L17 23 Z" fill="currentColor"/></g>) :
      kind==="shield" ? [0,1,2].map(i=><path key={i} transform={`translate(${i*5} ${i*7})`} d="M110 42 L145 56 V90 Q145 120 110 138 Q75 120 75 90 V56 Z M95 88 L106 100 L128 75"/>) :
      kind==="network" ? <>{Array.from({length:9},(_,i)=>{const x=20+(i*37+seed%23)%125,y=30+i*19;return <g key={i}><path d={`M80 110 L${x} ${y} L${150-x/2} ${y+15}`}/><circle cx={x} cy={y} r="4" fill="currentColor"/></g>})}</> :
      kind==="stars" ? <><path d="M60 160 V110 H73 V85 L84 64 L95 85 V110 H108 V70 L120 42 L132 70 V160 Z"/>{Array.from({length:12},(_,i)=><path key={i} transform={`translate(${(i*43)%150} ${20+(i*29)%160})`} d="M-4 0 H4 M0 -4 V4"/>)}</> :
      kind==="wave" || kind==="ribbon" || kind==="energy" || kind==="streak" ? Array.from({length:7},(_,i)=><path key={i} strokeWidth={i===3?4:1.2} opacity={.35+i*.09} d={`M-30 ${140+i*7} C45 ${220-i*12},85 ${15+i*10},190 ${65+i*7}`}/>) :
      [0,1,2,3].map(i=><ellipse key={i} cx="104" cy="110" rx={28+i*9} ry={65+i*8} transform={`rotate(${-35+i*22+seed%20} 104 110)`}/>)}
    </g>
  </svg>;
}

export default function ServiceCard({ service, lang, t, onViewPlans, themeOverride, independentOverride, preview = false }) {
  const { settings } = useSettings();
  const glowId = "card-edge-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const designHome=settings.websiteDesign?.overrides?.home;
  const popularLabel=localizedDesignText(designHome,"popular",lang,t.popularBadge);
  const unavailableLabel=localizedDesignText(designHome,"outOfStock",lang,t.outOfStock);
  const theme = normalizeCardTheme(themeOverride ?? settings.cardTheme);
  const { style: themeStyle, ...themeAttributes } = cardAppearance(theme);
  // Legacy no-op saves could set the override flag while all visuals were
  // still defaults. Keep the flag/value stored, but show current Original.
  const wantsIndependent = independentOverride ?? settings.websiteTheme?.cardOverride === true;
  const independent = wantsIndependent && (settings.websiteTheme?.theme !== "original" || themeAttributes["data-card-custom"] === "true");
  const [now, setNow] = useState(() => Date.now());
  const name = lang === "ar" ? service.nameAr : service.nameEn;
  const type =
    lang === "ar"
      ? service.typeAr || "مشترك / خاص"
      : service.typeEn || "Shared / Private";
  const currency = lang === "ar" ? "د.ك" : "KD";
  const offer = isActiveOffer(service, now);
  const oos = !offer && isOutOfStock(service);
  const startingPrice = oos
    ? 0
    : Math.min(
        service.prices.month ?? Infinity,
        service.prices.year ?? Infinity,
      );

  useEffect(() => {
    if (!service.offerExpiresAt) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [service.id, service.offerExpiresAt]);

  if (isExpiredOffer(service, now)) return null;
  const stacked = service.popular || theme.layout === "horizontal";
  const statusBadge = offer ? (
    <OfferBadge service={service} t={t} lang={lang} inline={Boolean(stacked)} />
  ) : oos ? (
    <span className={`service-oos-badge${stacked ? " service-oos-badge--inline" : ""}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path fill="currentColor" d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 5v6.59l4.2 4.2-1.41 1.41L11 14.41V7z" />
      </svg>
      {unavailableLabel}
    </span>
  ) : null;

  return (
    <article
      className={`card service-card neon-subscription${oos ? " service-card--oos" : ""}${offer ? " service-card--offer" : ""}`}
      id={preview ? undefined : service.id}
      {...themeAttributes}
      data-card-render={independent ? "independent" : "site"}
      style={{ ...themeStyle, "--brand": service.accent || "#168bff" }}
    >
      <CardAtmosphere service={service} />
      {theme.glow && theme.glowStrength > 0 && (
        <svg className="card-border-glow" aria-hidden="true" focusable="false">
          <defs><linearGradient id={glowId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" className="card-glow-stop-1" />
            <stop offset="26%" className="card-glow-stop-2" />
            <stop offset="52%" className="card-glow-stop-3" />
            <stop offset="78%" className="card-glow-stop-2" />
            <stop offset="100%" className="card-glow-stop-1" />
          </linearGradient></defs>
          <rect className="card-border-glow-base" x="1.5" y="1.5" width="99%" height="99%" rx="20" pathLength="100" style={{ stroke: `url(#${glowId})` }} />
          <rect className="card-border-glow-main" x="1.5" y="1.5" width="99%" height="99%" rx="20" pathLength="100" style={{ stroke: `url(#${glowId})` }} />
          <rect className="card-border-glow-tail" x="1.5" y="1.5" width="99%" height="99%" rx="20" pathLength="100" style={{ stroke: `url(#${glowId})` }} />
        </svg>
      )}
      {stacked && (service.popular || statusBadge) ? (
        <div className="service-badge-stack">
          {service.popular && <span className="service-popular-badge">🔥 {popularLabel}</span>}
          {statusBadge}
        </div>
      ) : statusBadge}
      <ServiceIcon service={service} eager={!preview} />
      <h3 className="service-card-name">{name}</h3>
      <p className="service-card-type">{type}</p>

      <div className="service-price-row neon-price">
        <div className="service-price-meta">
          <svg className="service-cal-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2z"
            />
          </svg>
          <span>{service.prices.month <= service.prices.year ? t.month : t.year}</span>
        </div>
        <div className="service-price-start">
          <span className="service-price-label">{oos ? "" : t.startingFrom}</span>
          <strong className="price-tag">
            {oos ? "—" : `${startingPrice} ${currency}`}
          </strong>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-primary btn-view-plans"
        disabled={oos}
        onClick={() => onViewPlans?.(service)}
      >
        {oos ? unavailableLabel : `${t.viewPlans} →`}
      </button>
    </article>
  );
}
