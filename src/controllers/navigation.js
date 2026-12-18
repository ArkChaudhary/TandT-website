/**
 * Navigation: active-state on scroll, smooth anchor scroll, and hash sync.
 * Works with or without Lenis (reduced-motion keeps native scroll).
 */

/** Shared click rules: only plain primary-button left clicks are hijacked. */
export function isPlainAnchorClick(event) {
  return !event.defaultPrevented
    && event.button === 0
    && !event.metaKey
    && !event.ctrlKey
    && !event.shiftKey
    && !event.altKey;
}

export function initNavigation(lenis, { reducedMotion = false } = {}) {
  const links = Array.from(document.querySelectorAll('.site-nav a[data-section]'));
  const sections = links
    .map((link) => document.getElementById(link.dataset.section))
    .filter(Boolean);
  if (!links.length || !sections.length) return { destroy() {} };

  let isProgrammaticScroll = false;
  let scrollFallbackTimer = null;

  const setActive = (id) => {
    links.forEach((link) => {
      const active = link.dataset.section === id;
      if (active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
      link.classList.toggle('is-active', active);
    });
  };

  const clearProgrammaticScroll = () => {
    isProgrammaticScroll = false;
    if (scrollFallbackTimer) {
      clearTimeout(scrollFallbackTimer);
      scrollFallbackTimer = null;
    }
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
    if (location.hash !== hash) history.replaceState(null, '', hash);
  };

  // Use IntersectionObserver as a scroll-position signal; active section is the
  // one whose box contains the viewport probe line (top 20%, per rootMargin).
  const observer = new IntersectionObserver(
    () => {
      syncActiveFromScroll();
    },
    { rootMargin: '-20% 0px -55% 0px', threshold: 0 }
  );
  sections.forEach((section) => observer.observe(section));

  const focusTarget = (target) => {
    if (!target) return;
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    try {
      target.focus({ preventScroll: true });
    } catch {
      target.focus();
    }
  };

  const scrollToId = (id, { immediate = false, updateHash = false, moveFocus = false } = {}) => {
    const target = document.getElementById(id);
    if (!target) return false;

    isProgrammaticScroll = true;
    if (scrollFallbackTimer) clearTimeout(scrollFallbackTimer);

    setActive(id);
    if (updateHash) {
      const hash = `#${id}`;
      if (location.hash !== hash) history.pushState(null, '', hash);
    }
    if (moveFocus) focusTarget(target);

    const onDone = () => {
      clearProgrammaticScroll();
      const landedId = getActiveSectionId() || id;
      setActive(landedId);
      const landedHash = `#${landedId}`;
      if (location.hash !== landedHash) history.replaceState(null, '', landedHash);
      if (moveFocus) focusTarget(target);
    };

    if (lenis) {
      lenis.scrollTo(target, {
        offset: 0,
        immediate,
        onComplete: onDone,
      });
    } else {
      target.scrollIntoView({ behavior: immediate ? 'instant' : 'smooth', block: 'start' });
      // No Lenis callback in native mode; use a short fallback.
      scrollFallbackTimer = setTimeout(onDone, immediate ? 0 : 1500);
    }

    // Safety fallback for Lenis (e.g. interrupted/stopped scroll).
    if (lenis) {
      scrollFallbackTimer = setTimeout(() => {
        if (isProgrammaticScroll) onDone();
      }, 1500);
    }

    return true;
  };

  // In-page nav clicks.
  const onDocumentClick = (event) => {
    if (!isPlainAnchorClick(event)) return;

    // Contact CTAs keep their #get-started href for no-JS users, but the form
    // component owns their plain clicks. Let modified clicks fall through.
    if (event.target.closest('[data-contact-dialog]')) return;

    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute('href')?.slice(1);
    if (!id || !document.getElementById(id)) return;

    event.preventDefault();
    const hash = `#${id}`;
    const shouldPushHash = location.hash !== hash;
    scrollToId(id, { immediate: reducedMotion || !lenis, updateHash: false, moveFocus: true });
    if (shouldPushHash) history.pushState(null, '', hash);
  };

  // Deep link on load / back-forward.
  const onHashChange = () => {
    const id = location.hash.slice(1);
    if (!id) return;
    scrollToId(id, { immediate: reducedMotion || !lenis, updateHash: false, moveFocus: false });
  };

  document.addEventListener('click', onDocumentClick);
  window.addEventListener('hashchange', onHashChange);

  // Initial sync.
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
      document.removeEventListener('click', onDocumentClick);
      window.removeEventListener('hashchange', onHashChange);
    },
  };
}
