import { readAdvancedScreenMessage } from "../lib/websiteDesignPreview.js";
import { DESIGN_NAV_ITEMS, localizedDesignText } from "@shared/websiteDesign.js";
import { UiIcon } from "./UiIcon.jsx";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  FEATURED_SERVICE_IDS,
  buildWhatsAppUrl,
  fetchServices,
  nextSupportNumber,
  setSupportNumbers,
} from "../data/catalog.js";
import { cachedPublicServices } from "../lib/adminApi.js";
import { filterPublicServices } from "@shared/offers.js";
import { useSettings } from "../context/SettingsContext.jsx";
import AdminPanel from "./AdminPanel.jsx";
import FooterAtmosphere from "./FooterAtmosphere.jsx";
import WebsiteFooterAtmosphere from "./WebsiteFooterAtmosphere.jsx";
import { websiteFooterScene } from "@shared/websiteTheme.js";
import { DEFAULT_FOOTER_THEME } from "@shared/themeCustomization.js";
import { footerAppearance } from "../lib/themeAppearance.js";
import ComplaintForm from "./ComplaintForm.jsx";
import CartPopup from "./CartPopup.jsx";
import GlassModal from "./GlassModal.jsx";
import Logo from "./Logo.jsx";
import OwnerBlock from "./OwnerBlock.jsx";
import SocialLinks from "./SocialLinks.jsx";
import { useCart } from "../cart/CartContext.jsx";
import useScrollMotion from "../hooks/useScrollMotion.js";
import WebsiteEntrance from "./WebsiteEntrance.jsx";
import { websiteThemePreview } from "../lib/websiteThemeRuntime.js";

const smoothBehavior = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
const normalNavigation = event => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

// A regular header/Home click must request a new document, not just update the
// React route. Keep the resolved Link href (including a deployment base path)
// and treat same-page hash navigation as a true reload too.
function reloadHomepage(event) {
  event.preventDefault();
  const home = new URL(event.currentTarget.href);
  if (home.pathname === window.location.pathname && home.search === window.location.search) {
    window.history.replaceState(window.history.state, "", home.href);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    window.location.reload();
  } else {
    window.location.assign(home.href);
  }
}

function formatWhatsAppDisplay(num) {
  const digits = String(num || "").replace(/\D/g, "");
  return digits ? `+${digits}` : "";
}

export default function Layout({ lang, setLang, t }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const designHeader = settings.websiteDesign?.overrides?.header;
  const designFooter = settings.websiteDesign?.overrides?.footer;
  const effectiveFooterTheme=(designFooter?.primary||designFooter?.secondary)?{...settings.footerTheme,
    primary:designFooter.primary||settings.footerTheme.primary,secondary:designFooter.secondary||settings.footerTheme.secondary}:settings.footerTheme;
  const menuOrder = designHeader?.menuOrder?.length ? designHeader.menuOrder : DESIGN_NAV_ITEMS;
  const menuIcon = (name) => designHeader?.menuIcons === "show" ? <UiIcon name={name} className="ui-icon design-menu-icon" /> : null;
  const footerScene = websiteFooterScene(settings.websiteTheme);
  const isHome = location.pathname === "/" || location.pathname === "";
  const [modal, setModal] = useState(websiteThemePreview?.screen==="about"?"about":websiteThemePreview?.screen==="complaint"?"complaint":null);
  const [activeSection, setActiveSection] = useState(null);
  const introEnabled = settings.websiteTheme.introEnabled && (!websiteThemePreview || websiteThemePreview.intro);
  const [entrance, setEntrance] = useState(() => isHome && introEnabled && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const showEntrance=entrance && introEnabled;
  const [brandCycle, setBrandCycle] = useState(0);
  const finishEntrance = useCallback(() => { setEntrance(false); setBrandCycle(v => v + 1); }, []);
  const [adminOpen, setAdminOpen] = useState(websiteThemePreview?.screen==="login");
  const [menuOpen, setMenuOpen] = useState(false);
  const [subsOpen, setSubsOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [services, setServices] = useState(
    () => cachedPublicServices() || [],
  );
  const subsRef = useRef(null);
  const cartRef = useRef(null);
  const langRef = useRef(null);
  const shellRef = useRef(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [previewScreen,setPreviewScreen]=useState(websiteThemePreview?.screen||"storefront");
  const previewScreenRef=useRef(websiteThemePreview?.screen||"storefront");
  useEffect(()=>{
    if(!websiteThemePreview?.designId)return;
    const onScreen=event=>{
      const next=readAdvancedScreenMessage(event,websiteThemePreview.designId);
      if(!next||next===previewScreenRef.current)return;
      previewScreenRef.current=next;
      setPreviewScreen(next);
      setModal(next==="about"?"about":next==="complaint"?"complaint":null);
      setAdminOpen(next==="login");
      setCartOpen(false);setMenuOpen(false);setSubsOpen(false);setLangOpen(false);
      if(next!=="storefront")setEntrance(false);
    };
    window.addEventListener("message",onScreen);
    return()=>window.removeEventListener("message",onScreen);
  },[]);

  const activeNav = modal || (!isHome ? "complaint" : location.hash ? "subscriptions" : activeSection);
  useScrollMotion(shellRef);
  const { totalItems } = useCart();

  const whatsappNumbers = useMemo(
    () =>
      settings.whatsappNumbers?.length
        ? settings.whatsappNumbers
        : ["923228791573", "923014968769"],
    [settings.whatsappNumbers],
  );
  const complaintEmail = settings.complaintEmail || "global2stor2@gmail.com";
  const aboutText = lang === "ar" ? settings.aboutAr : settings.aboutEn;
  const ownersText =
    (lang === "ar" ? settings.ownersAr : settings.ownersEn) || t.footerOwners;

  useEffect(() => {
    setSupportNumbers(whatsappNumbers);
  }, [whatsappNumbers]);

  const refreshServices = useCallback((list) => {
    if (Array.isArray(list)) {
      setServices(list);
      return;
    }
    fetchServices()
      .then((next) => {
        if (Array.isArray(next)) {
          setServices(next);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshServices();
    const onUpdate = (event) => refreshServices(event.detail?.services);
    window.addEventListener("gs:services-updated", onUpdate);
    return () => window.removeEventListener("gs:services-updated", onUpdate);
  }, [refreshServices]);

  useEffect(() => {
    setMenuOpen(false);
    setSubsOpen(false);
    setLangOpen(false);
    setCartOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onDoc = (e) => {
      if (subsRef.current && !subsRef.current.contains(e.target)) {
        setSubsOpen(false);
      }
      if (langRef.current && !langRef.current.contains(e.target)) {
        setLangOpen(false);
      }
      if (
        cartOpen &&
        cartRef.current &&
        !cartRef.current.contains(e.target) &&
        !e.target.closest?.(".cart-sheet") &&
        !e.target.closest?.(".cart-backdrop")
      ) {
        setCartOpen(false);
      }
    };
    document.addEventListener("pointerdown", onDoc);
    return () => document.removeEventListener("pointerdown", onDoc);
  }, [cartOpen]);

  const featured = useMemo(() => {
    const visible = filterPublicServices(services);
    const byId = new Map(visible.map((s) => [s.id, s]));
    const picked = FEATURED_SERVICE_IDS.map((id) => byId.get(id)).filter(Boolean);
    if (picked.length >= 3) return picked.slice(0, 3);
    return visible.slice(0, 3);
  }, [services]);

  const openFab = useCallback(() => {
    if(websiteThemePreview)return;
    const phone = nextSupportNumber();
    const msg =
      lang === "ar"
        ? "مرحباً، أحتاج مساعدة من GlobalStore.com"
        : "Hello, I need help from GlobalStore.com";
    window.open(buildWhatsAppUrl(phone, msg), "_blank", "noopener,noreferrer");
  }, [lang]);

  const goHome = useCallback(() => {
    setActiveSection("home");
    setModal(null);
    setMenuOpen(false);
    setSubsOpen(false);
    if (isHome) {
      if (window.location.hash) {
        navigate("/", { replace: true });
      }
      window.scrollTo({ top: 0, behavior: smoothBehavior() });
      return;
    }
    navigate("/");
  }, [isHome, navigate]);

  const handleHomeLink = useCallback(event => {
    if (!normalNavigation(event)) return;
    if (!websiteThemePreview) { reloadHomepage(event); return; }
    event.preventDefault();
    goHome();
  }, [goHome]);

  // Keep the draft admin preview in place; public storefront clicks reload.
  const handleLogo = useCallback(event => {
    if (!normalNavigation(event)) return;
    if (!websiteThemePreview) { reloadHomepage(event); return; }
    if (isHome) event.preventDefault();
    setBrandCycle(v => v + 1);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    shellRef.current?.querySelectorAll(".header-actions .header-icon-btn, .header-actions .lang-menu-toggle, .header-actions .nav-toggle")
      .forEach((el, index) => {
        if (!el.animate) return;
        el.animate([{transform:"translateY(0)"},{transform:"translateY(-3px)"},{transform:"translateY(0)"}],
          {duration:380,delay:index*65,easing:"ease-in-out"});
      });
  }, [isHome]);

  const openServices = useCallback(() => {
    setActiveSection("subscriptions");
    setSubsOpen(false);
    setMenuOpen(false);
    setModal(null);
    if (isHome) {
      document.getElementById("services")?.scrollIntoView({ behavior: smoothBehavior() });
    } else {
      sessionStorage.setItem("gs_scroll_services", "1");
      navigate("/#services");
    }
  }, [isHome, navigate]);

  const openModal = useCallback((id) => {
    setModal(id);
    setMenuOpen(false);
    setSubsOpen(false);
  }, []);

  const closeModal = useCallback(() => setModal(null), []);

  useEffect(() => {
    if (!isHome || location.hash !== "#services") return;
    const fromNav = sessionStorage.getItem("gs_scroll_services") === "1";
    if (!fromNav) {
      window.history.replaceState(null, "", `${location.pathname}${location.search}`);
      return;
    }
    sessionStorage.removeItem("gs_scroll_services");
    requestAnimationFrame(() => {
      document.getElementById("services")?.scrollIntoView({ behavior: smoothBehavior() });
    });
  }, [location.hash, location.pathname, location.search, isHome]);

  useEffect(() => {
    const onOpen = (e) => {
      if (typeof e.detail === "string") openModal(e.detail);
    };
    window.addEventListener("gs:open-modal", onOpen);
    return () => window.removeEventListener("gs:open-modal", onOpen);
  }, [openModal]);

  const navItems = {
    home: (<li key="home" data-design-nav="home">
                <Link to="/" className="nav-link-btn" data-active={activeNav === "home"} onClick={handleHomeLink}>
                  {menuIcon("globe")}{t.navHome}
                </Link>
              </li>),
    subscriptions: (<li key="subscriptions" data-design-nav="subscriptions" className={`nav-dropdown${subsOpen ? " open" : ""}`} ref={subsRef}>
                <button
                  type="button"
                  className="nav-link-btn"
                  data-active={activeNav === "subscriptions" || subsOpen}
                  aria-expanded={subsOpen}
                  aria-haspopup="true"
                  onClick={() => setSubsOpen((v) => !v)}
                >
                  {menuIcon("grid")}{t.navSubscriptions}
                  <svg className="nav-caret" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="currentColor" d="M7 10l5 5 5-5z" />
                  </svg>
                </button>
                {subsOpen ? (
                  <div className="nav-dropdown-panel" role="menu">
                    {featured.map((service) => {
                      const label = lang === "ar" ? service.nameAr : service.nameEn;
                      return (
                        <a
                          key={service.id}
                          role="menuitem"
                          href={`/#${service.id}`}
                          onClick={(e) => {
                            e.preventDefault();
                            setActiveSection("subscriptions");
                            setSubsOpen(false);
                            setMenuOpen(false);
                            navigate(`/#${service.id}`);
                          }}
                        >
                          <span aria-hidden="true">{service.icon}</span>
                          {label}
                        </a>
                      );
                    })}
                    <button
                      type="button"
                      className="nav-dropdown-more"
                      role="menuitem"
                      onClick={openServices}
                    >
                      {t.navViewMore}
                    </button>
                  </div>
                ) : null}
              </li>),
    how: (<li key="how" data-design-nav="how">
                <button
                  type="button"
                  className="nav-link-btn"
                  data-active={activeNav === "how"}
                  aria-haspopup="dialog"
                  aria-expanded={modal === "how"}
                  onClick={() => openModal("how")}
                >
                  {menuIcon("rocket")}{t.navHowItWorks}
                </button>
              </li>),
    about: (<li key="about" data-design-nav="about">
                <button
                  type="button"
                  className="nav-link-btn"
                  data-active={activeNav === "about"}
                  aria-haspopup="dialog"
                  aria-expanded={modal === "about"}
                  onClick={() => openModal("about")}
                >
                  {menuIcon("users")}{t.aboutTitle}
                </button>
              </li>),
    contact: (<li key="contact" data-design-nav="contact">
                <button
                  type="button"
                  className="nav-link-btn"
                  data-active={activeNav === "contact"}
                  aria-haspopup="dialog"
                  aria-expanded={modal === "contact"}
                  onClick={() => openModal("contact")}
                >
                  {menuIcon("phone")}{t.navContact}
                </button>
              </li>),
    complaint: (<li key="complaint" data-design-nav="complaint">
                <button
                  type="button"
                  className="nav-link-btn"
                  data-active={activeNav === "complaint"}
                  aria-haspopup="dialog"
                  aria-expanded={modal === "complaint"}
                  onClick={() => openModal("complaint")}
                >
                  {menuIcon("message")}{t.navComplaint}
                </button>
              </li>),
  };

  return (
    <>
    <WebsiteEntrance active={showEntrance} onFinish={finishEntrance} lang={lang} theme={settings.websiteTheme} design={settings.websiteDesign?.overrides}/>
    <div className={`app-shell${isHome ? " home-shell" : ""}`} ref={shellRef} data-entrance={showEntrance ? "true" : undefined} inert={showEntrance ? true : undefined}>
      <header className="site-header" data-design-header-scroll={designHeader?.scroll || "theme"} data-design-brand-name={designHeader?.brandName || "theme"}>
        <div className="container header-inner">
          <Link to="/" className="logo" aria-label={localizedDesignText(designHeader,"name",lang,"GlobalStore.com")} onClick={handleLogo}>
            <Logo key={brandCycle} showTagline lang={lang} headerLogo />
          </Link>

          <nav className={`site-nav${menuOpen ? " open" : ""}`} aria-label="Primary">
            <ul className="nav-links">
              {menuOrder.map(id=>navItems[id])}
            </ul>
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="header-icon-btn header-whatsapp"
              aria-label={t.fabLabel}
              onClick={openFab}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  fill="currentColor"
                  d="M12.04 2c-5.46 0-9.91 4.43-9.91 9.9 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.9-4.44 9.9-9.9C21.95 6.44 17.5 2 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.26 8.26 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.55-3.7 8.24-8.24 8.24zm4.52-6.16c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.8-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.48-1.38-1.73-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.35-.76-1.85-.2-.48-.4-.42-.56-.42h-.48c-.17 0-.43.06-.66.31-.22.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74 1.75.76 2.22.76 2.64.68.4-.08 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.17-.47-.29z"
                />
              </svg>
            </button>

            <div className="header-cart" ref={cartRef}>
              <button
                type="button"
                className="header-icon-btn header-cart-btn"
                aria-label={t.cartTitle}
                aria-expanded={cartOpen}
                onClick={() => setCartOpen((v) => !v)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path
                    fill="currentColor"
                    d="M7 18c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1 1 0 0 0 20 4H5.21l-.94-2H1zm16 16c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"
                  />
                </svg>
                {totalItems > 0 ? (
                  <span className="cart-badge">{totalItems > 99 ? "99+" : totalItems}</span>
                ) : null}
              </button>
              <CartPopup
                open={cartOpen}
                onClose={() => setCartOpen(false)}
                lang={lang}
                t={t}
              />
            </div>

            <div className="lang-switch" ref={langRef}>
              <button
                type="button"
                className="lang-menu-toggle"
                aria-label="Language"
                aria-haspopup="menu"
                aria-expanded={langOpen}
                onClick={() => setLangOpen((open) => !open)}
              >
                {lang.toUpperCase()}
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path fill="currentColor" d="m7 10 5 5 5-5z" />
                </svg>
              </button>
              {langOpen ? (
                <div className="lang-menu" role="menu" aria-label="Language">
                  <button
                    type="button"
                    className={`lang-option${lang === "en" ? " active" : ""}`}
                    role="menuitemradio"
                    aria-checked={lang === "en"}
                    onClick={() => {
                      setLang("en");
                      setLangOpen(false);
                    }}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    className={`lang-option${lang === "ar" ? " active" : ""}`}
                    role="menuitemradio"
                    aria-checked={lang === "ar"}
                    onClick={() => {
                      setLang("ar");
                      setLangOpen(false);
                    }}
                  >
                    العربية
                  </button>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              disabled={Boolean(websiteThemePreview)}
              className="header-icon-btn header-admin"
              aria-label={t.navAdmin}
              title={t.navAdmin}
              aria-haspopup="dialog"
              aria-expanded={adminOpen}
              onClick={() => {
                setModal(null);
                setAdminOpen(true);
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  fill="currentColor"
                  d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"
                />
              </svg>
            </button>

            <button
              type="button"
              className={`nav-toggle${menuOpen ? " open" : ""}`}
              aria-expanded={menuOpen}
              aria-label={t.navMenu}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      <Outlet />

      <footer className="site-footer" data-website-footer-scene={footerScene || undefined}
        {...footerAppearance(footerScene ? DEFAULT_FOOTER_THEME : effectiveFooterTheme)}>
        {footerScene ? <WebsiteFooterAtmosphere key={footerScene} scene={footerScene} /> : <FooterAtmosphere value={effectiveFooterTheme} />}
        <div className="container footer-grid footer-grid--compact">
          <div className="footer-brand-block">
            <strong className="footer-brand">
              <Logo className="logo-footer" lang={lang} />
            </strong>
            {designFooter?.owners!=="hide" && (<p className="footer-meta-line">
              <span>{ownersText}</span>
            </p>)}
            {designFooter?.social!=="hide" && (<SocialLinks t={t} />)}
          </div>
          <div className="footer-contact-block">
              <span className="footer-phones"><span className="footer-wa-icon"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  fill="currentColor"
                  d="M12.04 2c-5.46 0-9.91 4.43-9.91 9.9 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.9-4.44 9.9-9.9C21.95 6.44 17.5 2 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.26 8.26 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.55-3.7 8.24-8.24 8.24zm4.52-6.16c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.8-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.48-1.38-1.73-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.35-.76-1.85-.2-.48-.4-.42-.56-.42h-.48c-.17 0-.43.06-.66.31-.22.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74 1.75.76 2.22.76 2.64.68.4-.08 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.17-.47-.29z"
                />
              </svg></span>
                <span>{lang === "ar" ? "واتساب" : "WhatsApp"}:</span>
                {whatsappNumbers.map((num, index) => (
                  <span key={num}>
                    {index > 0 && "· "}<bdi dir="ltr">{formatWhatsAppDisplay(num)}</bdi>
                  </span>
                ))}
              </span>
              <span className="footer-email"><svg className="footer-mail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 9 7 9-7"/></svg>
                {lang === "ar" ? "البريد الإلكتروني" : "Email Id"}:{" "}
                <a dir="ltr" href={`mailto:${complaintEmail}`}>{complaintEmail}</a>
              </span>
          </div>
          {designFooter?.developer!=="hide" && (<div className="developer-credit" dir="ltr">
            <span>Designed &amp; Developed by</span>
            <div className="developer-name-slot">
              <strong className="footer-developer-name">Yunusbasha Shaik</strong>
            </div>
            <span>Developer <span aria-hidden="true">&lt;/&gt;</span></span>
          </div>)}
        </div>
      </footer>

      {modal === "how" ? (
        <GlassModal title={t.howTitle} onClose={closeModal}>
          <ol className="how-steps">
            {t.howSteps.map((step) => (
              <li key={step.title}>
                <strong>{step.title}</strong>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </GlassModal>
      ) : null}

      {modal === "about" ? (
        <GlassModal title={t.aboutTitle} onClose={closeModal} className="design-about-dialog public-about-glass">
          <div className="public-info-hero"><span className="admin-action-icon"><UiIcon name="globe" /></span><p className="modal-prose">{aboutText || t.brandIntro}</p></div>
          <OwnerBlock label={t.adminOwnerBlock} text={ownersText} />
          <SocialLinks t={t} />
        </GlassModal>
      ) : null}

      {modal === "contact" ? (
        <GlassModal title={t.contactTitle} onClose={closeModal}>
          <div className="contact-details">
            <OwnerBlock label={t.adminOwnerBlock} text={ownersText} />
            <ul>
              {whatsappNumbers.map((num) => (
                <li key={num}>
                  <span>{t.contactPhone}</span>
                  <a href={`https://wa.me/${String(num).replace(/\D/g, "")}`}>
                    {formatWhatsAppDisplay(num)}
                  </a>
                </li>
              ))}
              <li>
                <span>{t.contactEmail}</span>
                <a href={`mailto:${complaintEmail}`}>{complaintEmail}</a>
              </li>
            </ul>
            <button type="button" className="btn btn-whatsapp" onClick={openFab}>
              {t.fabLabel}
            </button>
          </div>
        </GlassModal>
      ) : null}

      {modal === "complaint" ? (
        <GlassModal title={t.complaintTitle} onClose={closeModal} className="design-complaint-dialog public-complaint-glass" wide>
          <div className="public-info-hero"><span className="admin-action-icon"><UiIcon name="headset" /></span><p className="modal-prose complaint-modal-lead">{t.complaintLead}</p></div>
          <ComplaintForm t={t} />
        </GlassModal>
      ) : null}

      {(!websiteThemePreview || previewScreen==="login") && <AdminPanel previewOnly={Boolean(websiteThemePreview)} open={adminOpen} onClose={() => setAdminOpen(false)} t={t} />}
    </div>
    </>
  );
}
