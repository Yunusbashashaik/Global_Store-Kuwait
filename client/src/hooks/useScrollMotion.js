import { useEffect } from "react";

const REVEAL = "[data-reveal]";
const CARD = ".home-main .service-card";
export default function useScrollMotion(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const header = root.querySelector(".site-header");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const observed = new Set();
    const footer = root.querySelector("footer.site-footer");
    const footerObserver = footer && typeof IntersectionObserver === "function" ? new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.dataset.footerOffscreen = String(!entry.isIntersecting);
    }, { rootMargin: "120px 0px" }) : null;
    if (footerObserver) { footer.dataset.footerOffscreen = "true"; footerObserver.observe(footer); }
    // No scroll-driven transform, forced layout or catalog fade. Native browser scrolling
    // remains responsive; only the header's threshold and near-viewport card motion update.
    const reveal = typeof IntersectionObserver === "function" ? new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add("is-revealed");
        reveal.unobserve(entry.target);
      }
    }, { threshold: 0.10 }) : null;
    // This ONLY pauses expensive decorative animation, not rendering or image loading.
    const viewport = typeof IntersectionObserver === "function" ? new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.dataset.cardOffscreen = String(!entry.isIntersecting);
    }, { rootMargin: "180px 0px" }) : null;
    const observe = el => {
      if (el.matches(REVEAL)) {
        if (reduced.matches || !reveal) el.classList.add("is-revealed");
        else if (!el.classList.contains("is-revealed")) reveal.observe(el);
      }
      if (el.matches(CARD) && viewport && !observed.has(el)) {
        observed.add(el); el.dataset.cardOffscreen = "true"; viewport.observe(el);
      }
    };
    const scan = node => {
      if (node instanceof Element) observe(node);
      node.querySelectorAll?.(`${REVEAL}, ${CARD}`).forEach(observe);
    };
    scan(root);
    const mutations = new MutationObserver(records => {
      let removed = false;
      for (const record of records) {
        for (const node of record.addedNodes) if (node.nodeType === 1) scan(node);
        if (record.removedNodes.length) removed = true;
      }
      if (removed) for (const el of observed) if (!root.contains(el)) { viewport?.unobserve(el); observed.delete(el); }
    });
    mutations.observe(root, { childList:true, subtree:true });
    const onMotionChange = () => { if (reduced.matches) root.querySelectorAll(REVEAL).forEach(el=>el.classList.add("is-revealed")); };
    reduced.addEventListener("change",onMotionChange);
    // Measure header only on layout/resize, never during a scroll.
    const resizeHeader = () => { if (header) root.style.setProperty("--site-header-height", header.offsetHeight+"px"); };
    resizeHeader();
    const resize = typeof ResizeObserver === "function" ? new ResizeObserver(resizeHeader) : null;
    if (header) resize?.observe(header);
    let past, scrolling = false, idleTimer;
    const setScrolling = active => {
      if (scrolling === active) return;
      scrolling = active;
      document.documentElement.toggleAttribute("data-ui-scrolling", active);
      // Seasonal canvas also sleeps while the compositor handles native scrolling.
      window.dispatchEvent(new Event("gs:scrollstate"));
    };
    const syncHeader = () => {
      const next = window.scrollY > 0;
      if (past !== next) { past = next; header?.classList.toggle("is-scrolled", next); }
    };
    const onScroll = () => {
      syncHeader();
      setScrolling(true);
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => setScrolling(false), 320);
    };
    syncHeader();
    window.addEventListener("scroll", onScroll, { passive:true });
    return () => {
      reveal?.disconnect(); viewport?.disconnect(); footerObserver?.disconnect(); resize?.disconnect(); mutations.disconnect();
      observed.forEach(el=>delete el.dataset.cardOffscreen); observed.clear();
      if (footer) delete footer.dataset.footerOffscreen;
      reduced.removeEventListener("change",onMotionChange);
      window.removeEventListener("scroll",onScroll);
      window.clearTimeout(idleTimer);
      setScrolling(false);
    };
  }, [rootRef]);
}
