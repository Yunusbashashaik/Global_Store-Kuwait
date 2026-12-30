import { useSettings } from "../context/SettingsContext.jsx";
import { DESIGN_HOME_ITEMS, localizedDesignText } from "@shared/websiteDesign.js";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import CatalogSearchBar from "../components/CatalogSearchBar.jsx";
import ServicesSection from "../components/ServicesSection.jsx";
import { UiIcon } from "../components/UiIcon.jsx";
import ViewPlansModal from "../components/ViewPlansModal.jsx";
import { fetchServices } from "../data/catalog.js";
import { cachedPublicServices } from "../lib/adminApi.js";
import { categories, categoryOf } from "../data/categories.js";
import { filterCatalog } from "../lib/filterCatalog.js";
import { filterPublicServices } from "@shared/offers.js";

export default function HomePage({ lang, t }) {
  const {settings}=useSettings();
  const designHome=settings.websiteDesign?.overrides?.home;
  const sectionOrder=designHome?.sectionOrder?.length?designHome.sectionOrder:DESIGN_HOME_ITEMS;
  const [services, setServices] = useState(
    () => { const cached = cachedPublicServices(); return cached?.length ? cached : null; },
  );
  const [loadError, setLoadError] = useState(() =>
    document.querySelector('meta[name="catalog-stale"]') ? t.servicesLoadFallback : "",
  );
  const [plansService, setPlansService] = useState(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

  useEffect(() => {
    // Keep first paint at the hero — never auto-jump to Popular Subscriptions.
    if (window.location.hash === "#services" || window.location.hash === "#top") {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    }
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let revision = 0;
    let retry;
    const load = (event) => {
      clearTimeout(retry);
      const request = ++revision;
      const fromEvent = event?.detail?.services;
      if (Array.isArray(fromEvent)) {
        if (!cancelled) {
          setServices(fromEvent);
          setLoadError("");
        }
        return;
      }
      fetchServices()
        .then((list) => {
          if (!cancelled && request === revision && Array.isArray(list)) {
            setServices(list);
            setLoadError("");
          }
        })
        .catch(() => {
          if (!cancelled && request === revision) {
            setLoadError(t.servicesLoadFallback);
            retry = setTimeout(load, 30000);
          }
        });
    };
    load();
    window.addEventListener("gs:services-updated", load);
    return () => {
      cancelled = true;
      clearTimeout(retry);
      window.removeEventListener("gs:services-updated", load);
    };
  }, [t.servicesLoadFallback]);

  const activeQuery=designHome?.searchVisible==="hide"?"":query;
  const activeCategory=designHome?.filtersVisible==="hide"?"all":category;
  const visibleServices = useMemo(
    () => filterCatalog(filterPublicServices(services || []).filter(
      item => activeCategory === "all" || categoryOf(item) === activeCategory
    ), activeQuery),
    [services, activeQuery, activeCategory],
  );

  // A featured link can point to a card hidden by the current category or search.
  const { hash, key } = useLocation();
  const lastJump = useRef(null);
  useEffect(() => {
    if (!hash || hash === "#services" || hash === "#top" || lastJump.current === key) return;
    const id = hash.slice(1);
    if (!services?.some((service) => service.id === id)) return;
    const card = document.getElementById(id);
    if (!card) {
      setCategory("all");
      setQuery("");
      return;
    }
    lastJump.current = key;
    // Layout offsets exclude the temporary transforms used by the reveal animation.
    let top = 0;
    for (let node = card; node; node = node.offsetParent) top += node.offsetTop;
    const header = document.querySelector(".site-header");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: top - (header?.offsetHeight || 0) - 12, behavior: reduce ? "instant" : "smooth" });
  }, [hash, key, services, visibleServices]);

  const customHeadline=localizedDesignText(designHome,"headline",lang,"");
  const headline = customHeadline?{before:customHeadline,highlight:"",after:""}:t.heroHeadlineParts || {
    before: t.heroHeadline,
    highlight: "",
    after: "",
  };

  const scrollToServices = () => {
    document.getElementById("services")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const sections = {
    hero: designHome?.heroVisible!=="hide" ? (<section data-design-section="hero"
        className="hero-banner"
        id="top"
      >
        <div className="hero-banner-media" aria-hidden="true" />
        <div className="container hero">
          <div className="hero-layout">
            <div className="hero-copy">
              <p className="hero-badge">
                <span aria-hidden="true">★</span> {localizedDesignText(designHome,"heroBadge",lang,t.heroBadge)}
              </p>
              <h1>
                {headline.before}
                {headline.highlight ? (
                  <span className="hero-highlight">{headline.highlight}</span>
                ) : null}
                {headline.after}
              </h1>
              <p className="hero-tagline">{localizedDesignText(designHome,"tagline",lang,t.tagline)}</p>
              <div className="hero-actions">
                <button type="button" className="btn btn-primary" onClick={scrollToServices}>
                  <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18">
                    <path
                      fill="currentColor"
                      d="M7 18c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1 1 0 0 0 20 4H5.21l-.94-2H1zm16 16c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"
                    />
                  </svg>
                  {localizedDesignText(designHome,"cta",lang,t.heroCta)}
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent("gs:open-modal", { detail: "how" }),
                    )
                  }
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18">
                    <path fill="currentColor" d="M8 5v14l11-7z" />
                  </svg>
                  {t.navHowItWorks}
                </button>
              </div>
              {designHome?.heroTrustVisible!=="hide" && (<ul className="hero-trust">
                {t.heroTrust.map((item) => (
                  <li
                    key={item.title}

                  >
                    <span className="hero-trust-icon" aria-hidden="true">
                      <UiIcon name={item.icon} />
                    </span>
                    <div>
                      <strong>{item.title}</strong>
                      <span>{item.body}</span>
                    </div>
                  </li>
                ))}
              </ul>)}
            </div>
          </div>
        </div>
      </section>) : null,
    trust: designHome?.trustVisible!=="hide" ? (<section data-design-section="trust" className="trust-bar-wrap">
        <div className="trust-bar container" aria-label={t.trustBarLabel}>
          {t.trustBarDetailed.map((item) => (
            <div
              key={item.title}
              className="trust-bar-item"

            >
              <span className="trust-icon" aria-hidden="true">
                <UiIcon name={item.icon} />
              </span>
              <div>
                <strong>{item.title}</strong>
                <span>{item.body}</span>
              </div>
            </div>
          ))}
        </div>
      </section>) : null,
    catalog: (<section data-design-section="catalog" className="catalog-band" id="services">
        <div className="container catalog">
          <div className="catalog-header">
            <h2>
              <span className="catalog-bar" aria-hidden="true" />
              {localizedDesignText(designHome,"catalogTitle",lang,t.catalogTitle)}
            </h2>
            {designHome?.searchVisible!=="hide" && (<CatalogSearchBar
              id="catalog-search"
              query={query}
              onQueryChange={setQuery}
              placeholder={t.catalogSearchPlaceholder}
              label={t.catalogSearchLabel}
              clearLabel={t.searchClear}
            />)}
          </div>
          {designHome?.filtersVisible!=="hide" && (<div className="catalog-filters" role="group" aria-label={lang === "ar" ? "فئة الخدمة" : "Service category"}>
            {categories.map(({ id, en, ar }) => (
              <button key={id} type="button" aria-pressed={category === id}
                onClick={() => setCategory(id)}>
                {lang === "ar" ? ar : en}
              </button>
            ))}
          </div>)}
          {loadError ? (
            <p role="status" className="catalog-note">
              {services?.length
                ? (lang === "ar"
                    ? "نعرض آخر قائمة محفوظة. يرجى تأكيد الأسعار والتوفر عبر واتساب قبل الطلب."
                    : "Showing the last saved catalog. Please confirm prices and availability on WhatsApp before ordering.")
                : loadError}
            </p>
          ) : null}
          {services === null || (loadError && !services.length) ? null : visibleServices.length ? (
            <ServicesSection
              services={visibleServices}
              lang={lang}
              t={t}
              onViewPlans={setPlansService}
            />
          ) : (
            <p className="catalog-empty" role="status">
              {activeQuery.trim() ? t.catalogSearchEmpty : activeCategory !== "all"
                ? (lang === "ar" ? "لا توجد اشتراكات في هذه الفئة." : "No subscriptions in this category.") : t.catalogEmpty}
              {(activeQuery.trim() || activeCategory !== "all") && (
                <button type="button" onClick={() => { setCategory("all"); setQuery(""); }}>
                  {lang === "ar" ? "عرض الكل" : "Show all"}
                </button>
              )}
            </p>
          )}
        </div>
      </section>),
    features: designHome?.featuresVisible!=="hide" ? (<section data-design-section="features" className="feature-bars container" aria-label={t.featureBarsLabel}>
        <div className="feature-bar feature-bar--dark">
          {t.featureBarDark.map((item) => (
            <div
              key={item.title}
              className="feature-bar-item"

            >
              <span className="feature-bar-icon" aria-hidden="true">
                <UiIcon name={item.icon} />
              </span>
              <div>
                <strong>{item.title}</strong>
                <span>{item.body}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="feature-bar feature-bar--support">
          {t.featureBarSupport.map((item) => (
            <div
              key={item.title}
              className="feature-bar-item"

            >
              <span className="feature-bar-icon" aria-hidden="true">
                <UiIcon name={item.icon} />
              </span>
              <div>
                <strong>{item.title}</strong>
                <span>{item.body}</span>
              </div>
            </div>
          ))}
        </div>
      </section>) : null,
  };

  return (
    <main className="home-main">
      {sectionOrder.map(id=><Fragment key={id}>{sections[id]}</Fragment>)}

      {plansService ? (
        <ViewPlansModal
          service={plansService}
          lang={lang}
          t={t}
          onClose={() => setPlansService(null)}
        />
      ) : null}
    </main>
  );
}
