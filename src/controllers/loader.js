/** Visual loader created by JS so a no-JS visit still shows the full page. */
export class Loader {
  constructor() {
    this.element = null;
    this.fill = null;
    this.status = null;
    this.finished = false;
  }

  start() {
    if (this.element) return;
    const element = document.createElement('div');
    element.className = 'loader';
    element.id = 'loader';
    element.setAttribute('role', 'status');
    element.setAttribute('aria-live', 'polite');
    element.innerHTML = `
      <div class="loader__inner">
        <p class="loader__brand">Grilled Pixels</p>
        <div class="loader__bar"><span class="loader__fill"></span></div>
        <p class="loader__status">Loading assets</p>
      </div>`;
    document.body.prepend(element);
    this.element = element;
    this.fill = element.querySelector('.loader__fill');
    this.status = element.querySelector('.loader__status');
  }

  update(state) {
    if (!this.status || this.finished) return;
    const done = state.loaded + state.failed;
    const percent = state.total ? Math.round((done / state.total) * 100) : 100;
    if (this.fill) this.fill.style.width = `${percent}%`;
    this.status.textContent = state.timedOut
      ? 'Continuing with available assets'
      : `Loading assets ${done}/${state.total}`;
  }

  finish(state) {
    if (this.finished) return;
    this.finished = true;
    (state?.errors || []).forEach((message) => console.error('[assets]', message));
    (state?.missing || []).forEach((item) => {
      console.warn(`[assets] ${item.path}: ${item.message}${item.required ? ' (required)' : ''}`);
    });
    this.status && (this.status.textContent = state?.timedOut ? 'Ready' : 'Ready');
    this.element?.classList.add('loader--done');
  }
}
