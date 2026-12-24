/**
 * Shared header behaviour for landing and inner pages.
 * Sets data-nav="ready" so small screens use the menu toggle, while the
 * no-JavaScript layout keeps every navigation link visible.
 */
import { reducedMotion, saveMotion } from './motion.js';

export function initHeader() {
  const year = String(new Date().getFullYear());
  document.querySelectorAll('[data-current-year]').forEach((el) => { el.textContent = year; });
  document.querySelectorAll('[data-motion-toggle]').forEach((button) => {
    button.hidden = false;
    button.textContent = `Animations: ${reducedMotion ? 'off' : 'on'}`;
    button.addEventListener('click', () => {
      saveMotion(reducedMotion ? '1' : '0');
      location.reload();
    });
  });

  const toggle = document.querySelector('[data-menu-toggle]');
  const nav = document.querySelector('[data-site-nav]');
  const cta = document.querySelector('.site-header .header-cta');
  const enquiry = document.querySelector('.site-header .header-enquiry');
  document.documentElement.dataset.nav = 'ready';

  const setOpen = (open) => {
    toggle?.setAttribute('aria-expanded', String(open));
    toggle?.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    nav?.classList.toggle('is-open', open);
    cta?.classList.toggle('is-open', open);
    enquiry?.classList.toggle('is-open', open);
  };

  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
    window.matchMedia('(min-width: 901px)').addEventListener('change', (event) => {
      if (event.matches) setOpen(false);
    });
  }

  // Active page indicator for shared page links.
  const path = window.location.pathname.replace(/\/index\.html$/, '/');
  const normalized = path.endsWith('/') ? path : `${path}/`;
  const links = Array.from(nav?.querySelectorAll('a[href^="/"]') || []);
  links.forEach((link) => {
    const href = link.getAttribute('href');
    if (href === normalized) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  return { setOpen };
}
