/**
 * Navigation: active-state on scroll, smooth anchor scroll, and hash sync.
 * Works with or without Lenis (reduced-motion keeps native scroll).
 */
export function initNavigation(lenis) {
  const links = Array.from(document.querySelectorAll('.site-nav a[data-section]'));
  const sections = links
    .map((link) => document.getElementById(link.dataset.section))
    .filter(Boolean);
  if (!links.length || !sections.length) return;

  const setActive = (id) => {
    links.forEach((link) => {
      const active = link.dataset.section === id;
      if (active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
      link.classList.toggle('is-active', active);
    });
  };

  // Use IntersectionObserver for active-state; avoids depending on ScrollTrigger.
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const id = visible.target.id;
      setActive(id);
      const hash = `#${id}`;
      if (location.hash !== hash) history.replaceState(null, '', hash);
    },
    { rootMargin: '-20% 0px -55% 0px', threshold: [0, 0.25, 0.5] }
  );
  sections.forEach((section) => observer.observe(section));

  const scrollToId = (id, immediate = false) => {
    const target = document.getElementById(id);
    if (!target) return false;
    if (lenis) {
      lenis.scrollTo(target, { offset: 0, immediate });
    } else {
      target.scrollIntoView({ behavior: immediate ? 'auto' : 'smooth', block: 'start' });
    }
    setActive(id);
    return true;
  };

  // In-page nav clicks.
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute('href')?.slice(1);
    if (!id || !document.getElementById(id)) return;
    event.preventDefault();
    scrollToId(id);
    history.pushState(null, '', `#${id}`);
  });

  // Deep link on load / back-forward.
  const syncHash = (immediate = false) => {
    const id = location.hash.slice(1);
    if (id) scrollToId(id, immediate);
  };
  window.addEventListener('hashchange', () => syncHash(false));
  syncHash(true);

  // Default active state.
  setActive(location.hash.slice(1) || sections[0].id);
}
