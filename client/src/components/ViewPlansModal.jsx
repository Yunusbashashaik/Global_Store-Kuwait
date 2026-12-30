import { localizedDesignText } from "@shared/websiteDesign.js";
import { useSettings } from "../context/SettingsContext.jsx";
import "./subscription-glass.css";
import { useState } from "react";
import { useCart } from "../cart/CartContext.jsx";
import { isOutOfStock } from "../data/catalog.js";
import { isActiveOffer } from "@shared/offers.js";
import GlassModal from "./GlassModal.jsx";
import OfferBadge from "./OfferBadge.jsx";
import ServiceIcon from "./ServiceIcon.jsx";

export default function ViewPlansModal({ service, lang, t, onClose }) {
  const {settings}=useSettings();
  const unavailableLabel=localizedDesignText(settings.websiteDesign?.overrides?.home,"outOfStock",lang,t.outOfStock);
  const [duration, setDuration] = useState("month");
  const { addItem, getQty, increment, decrement, itemKey } = useCart();
  const oos = !isActiveOffer(service) && isOutOfStock(service);
  const price = oos ? 0 : service.prices[duration];
  const name = lang === "ar" ? service.nameAr : service.nameEn;
  const type =
    lang === "ar"
      ? service.typeAr || "مشترك / خاص"
      : service.typeEn || "Shared / Private";
  const description =
    lang === "ar" ? service.descriptionAr : service.descriptionEn;
  const currency = lang === "ar" ? "د.ك" : "KD";
  const qty = getQty(service.id, duration);
  const key = itemKey(service.id, duration);

  return (
    <GlassModal
      title={name}
      onClose={onClose}
      tone="dark"
      className="subscription-plan-glass"
    >
      <div className="view-plans-modal" style={{ "--brand": service.accent || "#168bff" }}>
        <div className="view-plans-hero">
          <ServiceIcon service={service} size="md" />
          <p className="service-card-type">{type}</p>
          {isActiveOffer(service) ? (
            <OfferBadge service={service} t={t} lang={lang} inline />
          ) : oos ? (
            <p className="service-oos-badge service-oos-badge--inline">{unavailableLabel}</p>
          ) : null}
        </div>

        <pre className="view-plans-desc">{description}</pre>

        <h3 className="choose-plan-title">{lang === "ar" ? "اختر خطتك" : "Choose Your Plan"}</h3>

        <div className="neon-plan-options" role="group" aria-label={lang === "ar" ? "المدة" : "Duration"}>
          <button
            type="button"
            className={duration === "month" ? "active" : ""}
            aria-pressed={duration === "month"}
            disabled={oos || !(Number(service.prices.month) > 0)}
            onClick={() => setDuration("month")}
          >
            <span className="neon-plan-label"><i aria-hidden="true" />{t.month}</span>
            <span className="plan-price">
              {oos || !(Number(service.prices.month) > 0) ? unavailableLabel : `${service.prices.month} ${currency}`}
            </span>
          </button>
          <button
            type="button"
            className={duration === "year" ? "active" : ""}
            aria-pressed={duration === "year"}
            disabled={oos || !(Number(service.prices.year) > 0)}
            onClick={() => setDuration("year")}
          >
            <span className="neon-plan-label"><i aria-hidden="true" />{t.year}</span>
            <span className="plan-price">
              {oos || !(Number(service.prices.year) > 0) ? unavailableLabel : `${service.prices.year} ${currency}`}
            </span>
          </button>
        </div>

        {(oos || !(Number(price) > 0)) ? (
          <button type="button" className="btn btn-primary btn-add-cart" disabled>
            {unavailableLabel}
          </button>
        ) : qty > 0 ? (
          <div className="qty-selector" aria-label={t.quantity}>
            <button
              type="button"
              aria-label={t.qtyDecrease}
              onClick={() => decrement(key)}
            >
              −
            </button>
            <span className="qty-value">{qty}</span>
            <button
              type="button"
              aria-label={t.qtyIncrease}
              onClick={() => increment(key)}
            >
              +
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-add-cart"
            onClick={() => addItem(service, duration, price)}
          >
            {t.addToCart}
          </button>
        )}
      </div>
    </GlassModal>
  );
}
