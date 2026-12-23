import Lenis from "lenis";
import "lenis/dist/lenis.css";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Styles are linked from index.html so they also apply with JavaScript disabled.
import { loadAnimationConfigs, loadSceneConfigs, loadSiteConfig, loadAssets, loadOptionalAssets, Loader } from "./loading.js";
import { AnimationEngine } from "./animations.js";
import { initHeader } from "./header.js";
import { initScenes } from "./scenes.js";
import { createProductCard, loadProducts } from "./product-data.mjs";
import { initEnquiryList } from "./enquiry-list.js";

const params = new URLSearchParams(location.search);
const debug = params.get("debug") === "1";
const motionOverride = params.get("motion");
const reducedMotion = motionOverride === "1"
  ? false
  : motionOverride === "0"
    ? true
    : window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (motionOverride === null) {
  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => location.reload());
}

const state = {
  configErrors: [],
  configWarnings: [],
  assets: null,
  siteConfig: null,
  scenes: {},
  sceneController: null,
  lenis: null,
  navigation: null,
  scroll: null,
  enquiryList: null,
  debug,
  reducedMotion,
};

initHeader();
state.enquiryList = initEnquiryList();

const header = document.querySelector(".site-header");
if (header) {
  new ResizeObserver(() => {
    document.documentElement.style.setProperty("--header-offset", `${header.offsetHeight}px`);
  }).observe(header);
}

state.engine = new AnimationEngine({
  reducedMotion,
  debug,
  onError: (message) => {
    state.configErrors.push(message);
    console.error("[config]", message);
  },
  onWarning: (message) => {
    state.configWarnings.push(message);
    console.warn("[config]", message);
  },
});
window.__clone = state;

const loader = new Loader();
loader.start();
loader.update({ loaded: 0, failed: 0, total: 0 });

(async () => {
  try {
    const [configResult, sceneResult, siteResult, productResult, assetResult] = await Promise.all([
      loadAnimationConfigs().catch((error) => ({ configs: [], errors: [error.message] })),
      loadSceneConfigs().catch((error) => ({ configs: [], errors: [error.message] })),
      loadSiteConfig().catch((error) => ({ config: null, errors: [error.message] })),
      loadProducts().then(
        (products) => ({ products }),
        (error) => ({ error })
      ),
      loadAssets("/config/assets.json", (progress) => loader.update(progress)).catch((error) => ({
        total: 0, loaded: 0, failed: 0, missing: [], errors: [error?.message || String(error)], timedOut: false, done: true, optional: [],
      })),
    ]);

    if (productResult.error) {
      state.configErrors.push("Product catalogue unavailable");
      console.error("[products] catalogue unavailable", productResult.error);
      renderFeaturedProducts(null);
    } else {
      document.dispatchEvent(new CustomEvent("products:updated", { detail: { products: productResult.products } }));
      renderFeaturedProducts(productResult.products);
    }
    state.configErrors.push(...(configResult.errors || []), ...(sceneResult.errors || []), ...(siteResult.errors || []));
    state.configWarnings.push(...(configResult.warnings || []), ...(sceneResult.warnings || []));
    state.siteConfig = siteResult.config;
    state.assets = assetResult;
    state.engine.configs = configResult.configs || [];
    state.configErrors.forEach((message) => console.error("[config]", message));
    state.configWarnings.forEach((message) => console.warn("[config]", message));

    const scrollController = initScroll({ reducedMotion });
    state.scroll = scrollController;
    state.lenis = scrollController?.lenis ?? null;
    if (!reducedMotion) {
      document.documentElement.dataset.motion = "full";
      state.lenis?.resize?.();
    }
    state.engine.init();
    state.sceneController = initScenes({
      configs: sceneResult.configs || [],
      reducedMotion,
      onError: (message) => {
        state.configErrors.push(message);
        console.error("[config]", message);
      },
      onWarning: (message) => {
        state.configWarnings.push(message);
        console.warn("[config]", message);
      },
    });
    state.scenes = state.sceneController.scenes;
    ScrollTrigger.refresh();
    state.navigation = initNavigation(state.lenis, { reducedMotion });
  } catch (error) {
    console.error("[boot]", error);
  } finally {
    loader.finish(state.assets);
    if (!reducedMotion) playEntrance();
  }

  loadOptionalAssets(state.assets?.optional);
})();

function renderFeaturedProducts(products) {
  const grid = document.querySelector("[data-featured-products]");
  if (!grid) return;
  grid.replaceChildren();
  const featured = products?.filter((product) => product.featured).slice(0, 6) || [];
  if (!featured.length) {
    const empty = document.createElement("p");
    empty.className = "featured-empty";
    empty.textContent = products
      ? "No featured products are available right now."
      : "Featured products are temporarily unavailable.";
    grid.appendChild(empty);
    return;
  }
  const fragment = document.createDocumentFragment();
  featured.forEach((product) => fragment.appendChild(createProductCard(product, { featured: true })));
  grid.appendChild(fragment);
}

function playEntrance() {
  const tl = gsap.timeline({
    delay: 0.25,
    defaults: { duration: 0.9, ease: "power3.out", clearProps: "transform,opacity,visibility" },
  });
  tl.from(".brand > span", { y: -16, autoAlpha: 0, stagger: 0.08 }, 0)
    .from(".site-nav a", { y: -16, autoAlpha: 0, stagger: 0.05 }, 0.12)
    .from(".header-cta, .site-header .enquiry-link", { y: -16, autoAlpha: 0, stagger: 0.04 }, 0.35)
    .from("#intro-title", { y: 40, autoAlpha: 0 }, 0.25)
    .from(".intro-inner p, .intro-inner .eyebrow", { y: 24, autoAlpha: 0, stagger: 0.06 }, 0.42)
    .from(".intro-inner .button", { y: 20, autoAlpha: 0, stagger: 0.06 }, 0.6);
}

export function initScroll({ reducedMotion = false } = {}) {
  if (reducedMotion) return { lenis: null, destroy() {} };
  const lenis = new Lenis({ autoRaf: false, duration: 1.2 });
  const onScroll = () => ScrollTrigger.update();
  lenis.on("scroll", onScroll);
  const onTick = (time) => { lenis.raf(time * 1000); };
  gsap.ticker.add(onTick);
  gsap.ticker.lagSmoothing(0);
  let destroyed = false;
  return {
    lenis,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      gsap.ticker.remove(onTick);
      lenis.off("scroll", onScroll);
      if (typeof lenis.destroy === "function") lenis.destroy();
    },
  };
}

export function initNavigation(lenis, { reducedMotion = false } = {}) {
  const links = Array.from(document.querySelectorAll(".site-nav a[data-section]"));
  const sections = links
    .map((link) => document.getElementById(link.dataset.section))
    .filter(Boolean);
  if (!links.length || !sections.length) return { destroy() {} };

  let isProgrammaticScroll = false;
  let scrollFallbackTimer = null;
  const setActive = (id) => {
    links.forEach((link) => {
      const active = link.dataset.section === id;
      if (active) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
      link.classList.toggle("is-active", active);
    });
  };
  const clearProgrammaticScroll = () => {
    isProgrammaticScroll = false;
    if (scrollFallbackTimer) { clearTimeout(scrollFallbackTimer); scrollFallbackTimer = null; }
  };
  const getActiveSectionId = () => {
    const probeY = window.innerHeight * 0.2;
    const containing = sections.filter((section) => {
      const rect = section.getBoundingClientRect();
      return rect.top <= probeY && rect.bottom > probeY;
    });
    const picked = containing[containing.length - 1] || sections[0];
    return picked?.id || null;
  };
  const syncActiveFromScroll = () => {
    if (isProgrammaticScroll) return;
    const id = getActiveSectionId();
    if (!id) return;
    setActive(id);
    const hash = `#${id}`;
    if (location.hash !== hash) history.replaceState(null, "", hash);
  };
  const observer = new IntersectionObserver(() => { syncActiveFromScroll(); }, { rootMargin: "-20% 0px -55% 0px", threshold: 0 });
  sections.forEach((section) => observer.observe(section));
  const focusTarget = (target) => {
    if (!target) return;
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    try { target.focus({ preventScroll: true }); } catch { target.focus(); }
  };
  const scrollToId = (id, { immediate = false, updateHash = false, moveFocus = false } = {}) => {
    const target = document.getElementById(id);
    if (!target) return false;
    isProgrammaticScroll = true;
    if (scrollFallbackTimer) clearTimeout(scrollFallbackTimer);
    setActive(id);
    if (updateHash) {
      const hash = `#${id}`;
      if (location.hash !== hash) history.pushState(null, "", hash);
    }
    if (moveFocus) focusTarget(target);
    const onDone = () => {
      clearProgrammaticScroll();
      const landedId = getActiveSectionId() || id;
      setActive(landedId);
      const landedHash = `#${landedId}`;
      if (location.hash !== landedHash) history.replaceState(null, "", landedHash);
      if (moveFocus) focusTarget(target);
    };
    if (lenis) {
      lenis.scrollTo(target, { offset: 0, immediate, onComplete: onDone });
    } else {
      target.scrollIntoView({ behavior: immediate ? "instant" : "smooth", block: "start" });
      scrollFallbackTimer = setTimeout(onDone, immediate ? 0 : 1500);
    }
    if (lenis) {
      scrollFallbackTimer = setTimeout(() => { if (isProgrammaticScroll) onDone(); }, 1500);
    }
    return true;
  };
  const onDocumentClick = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a[href^='#']");
    if (!link) return;
    const id = link.getAttribute("href")?.slice(1);
    if (!id || !document.getElementById(id)) return;
    event.preventDefault();
    const hash = `#${id}`;
    const shouldPushHash = location.hash !== hash;
    scrollToId(id, { immediate: reducedMotion || !lenis, updateHash: false, moveFocus: true });
    if (shouldPushHash) history.pushState(null, "", hash);
  };
  const onHashChange = () => {
    const id = location.hash.slice(1);
    if (!id) return;
    scrollToId(id, { immediate: reducedMotion || !lenis, updateHash: false, moveFocus: false });
  };
  document.addEventListener("click", onDocumentClick);
  window.addEventListener("hashchange", onHashChange);
  const initialId = location.hash.slice(1);
  if (initialId && document.getElementById(initialId)) {
    scrollToId(initialId, { immediate: true, updateHash: false, moveFocus: false });
  } else {
    setActive(getActiveSectionId() || sections[0].id);
  }
  return {
    destroy() {
      clearProgrammaticScroll();
      observer.disconnect();
      document.removeEventListener("click", onDocumentClick);
      window.removeEventListener("hashchange", onHashChange);
    },
  };
}