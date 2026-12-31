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
