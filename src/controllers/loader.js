/** Visual loader. Markup is in index.html so there is no flash of unstyled page;
 * JS adopts the existing element (or creates it as a fallback). */
export class Loader {
  constructor() {
    this.element = null;
    this.fill = null;
    this.status = null;
    this.finished = false;
  }

  start() {
    if (this.element) return;

    let element = document.getElementById('loader');
    if (!element) {
      element = document.createElement('div');
      element.className = 'loader';
      element.id = 'loader';
      element.setAttribute('role', 'status');
      element.setAttribute('aria-live', 'polite');
      element.innerHTML = `
        <div class="loader__inner">
          <p class="loader__brand">Grilled Pixels</p>
          <div class="loader__bar"><span class="loader__fill"></span></div>
          <p class="loader__status">Loading assets 0/0</p>
        </div>`;
      document.body.prepend(element);
    } else {
      element.setAttribute('role', element.getAttribute('role') || 'status');
      element.setAttribute('aria-live', element.getAttribute('aria-live') || 'polite');
    }

    this.element = element;
    this.fill = element.querySelector('.loader__fill');
    this.status = element.querySelector('.loader__status');
    if (this.fill) this.fill.style.width = '0%';
    if (this.status) this.status.textContent = 'Loading assets 0/0';
  }

  update(state) {
    if (!this.status || this.finished) return;
    const total = Number.isFinite(state?.total) ? state.total : 0;
    const loaded = Number.isFinite(state?.loaded) ? state.loaded : 0;
    const failed = Number.isFinite(state?.failed) ? state.failed : 0;
    const done = loaded + failed;
    const percent = total > 0 ? Math.round((done / total) * 100) : (state?.done ? 100 : 0);
    if (this.fill) this.fill.style.width = `${percent}%`;
    this.status.textContent = state?.timedOut
      ? 'Continuing with available assets'
      : `Loading assets ${done}/${total}`;
  }

  finish(state) {
    if (this.finished) return;
    this.finished = true;

    (state?.errors || []).forEach((message) => console.error('[assets]', message));
    (state?.missing || []).forEach((item) => {
      console.warn(`[assets] ${item.path}: ${item.message}${item.required ? ' (required)' : ''}`);
    });

    const missingCount = Array.isArray(state?.missing) ? state.missing.length : 0;
    const errorCount = Array.isArray(state?.errors) ? state.errors.length : 0;

    let message = 'Ready';
    if (state?.timedOut) {
      message = 'Continuing with available assets';
    } else if (missingCount > 0) {
      message = `Ready - ${missingCount} asset${missingCount === 1 ? '' : 's'} missing`;
    } else if (errorCount > 0) {
      message = 'Ready with errors';
    }

    if (this.status) this.status.textContent = message;
    if (this.fill) this.fill.style.width = '100%';
    this.element?.classList.add('loader--done');

    const remove = () => {
      if (this.element?.parentNode) this.element.remove();
    };
    if (this.element) {
      const onTransitionEnd = (event) => {
        if (event.target !== this.element) return;
        this.element.removeEventListener('transitionend', onTransitionEnd);
        remove();
      };
      this.element.addEventListener('transitionend', onTransitionEnd);
      setTimeout(remove, 600);
    }
  }
}
