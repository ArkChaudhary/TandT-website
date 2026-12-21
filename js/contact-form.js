// isPlainAnchorClick moved here to avoid a cycle when navigation merged into main.js
export function isPlainAnchorClick(event) {
  return !event.defaultPrevented
    && event.button === 0
    && !event.metaKey
    && !event.ctrlKey
    && !event.shiftKey
    && !event.altKey;
}

const DESCRIPTIONS = {
  name: 'Please enter your name.',
  email: 'Please enter a valid email address.',
  emailRequired: 'Please enter your email address.',
  message: 'Please enter at least 10 characters.',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Contact form: native modal dialog, accessible validation, mock/live submit
 * adapter and a honeypot. All copy for success/error comes from site.json.
 */
export function initContactForm({ config, lenis = null } = {}) {
  const dialog = document.getElementById('contact-dialog');
  const form = document.getElementById('contact-form');
  if (!dialog || !form) return { destroy() {}, status: 'unavailable' };

  const triggers = Array.from(document.querySelectorAll('a[data-contact-dialog]'));
  const closeButton = dialog.querySelector('[data-contact-close]');
  const retryButton = form.querySelector('[data-contact-retry]');
  const submitButton = form.querySelector('[data-contact-submit]');
  const statusEl = form.querySelector('[data-contact-status]');
  const honeypot = form.elements.website;

  const fieldConfig = [
    {
      key: 'name',
      el: form.elements.name,
      error: form.querySelector('[data-error-for="name"]'),
      validate: (value) => (value.trim() ? '' : DESCRIPTIONS.name),
    },
    {
      key: 'email',
      el: form.elements.email,
      error: form.querySelector('[data-error-for="email"]'),
      validate: (value) => {
        const trimmed = value.trim();
        if (!trimmed) return DESCRIPTIONS.emailRequired;
        return EMAIL_PATTERN.test(trimmed) ? '' : DESCRIPTIONS.email;
      },
    },
    {
      key: 'message',
      el: form.elements.message,
      error: form.querySelector('[data-error-for="message"]'),
      validate: (value) => (value.trim().length >= 10 ? '' : DESCRIPTIONS.message),
    },
  ].filter((field) => field.el && field.error);

  const formConfig = config?.form || {};
  const forceFail = new URLSearchParams(location.search).get('formfail') === '1';
  const state = {
    status: 'idle',
    trigger: null,
    message: '',
  };

  const setStatus = (status, message = '') => {
    state.status = status;
    state.message = message;
    form.dataset.state = status;
    statusEl.textContent = message;
    statusEl.setAttribute('role', status === 'error' ? 'alert' : 'status');
    retryButton.hidden = status !== 'error';
    submitButton.disabled = status === 'sending';
    submitButton.textContent = status === 'error' ? 'Try again' : 'Send message';
    form.setAttribute('aria-busy', status === 'sending' ? 'true' : 'false');
  };

  const clearErrors = () => {
    fieldConfig.forEach(({ el, error }) => {
      el.setAttribute('aria-invalid', 'false');
      error.textContent = '';
    });
  };

  const validateField = (field) => {
    const message = field.validate(field.el.value);
    if (message) {
      field.el.setAttribute('aria-invalid', 'true');
      field.error.textContent = message;
    } else {
      field.el.setAttribute('aria-invalid', 'false');
      field.error.textContent = '';
    }
    return message;
  };

  const reset = () => {
    form.reset();
    clearErrors();
    setStatus('idle');
  };

  const open = (trigger) => {
    state.trigger = trigger || null;
    reset();
    if (!dialog.open) dialog.showModal();
    lenis?.stop?.();
    fieldConfig[0]?.el.focus({ preventScroll: true });
  };

  const close = () => {
    if (dialog.open) dialog.close();
  };

  const onTriggerClick = (event) => {
    if (!isPlainAnchorClick(event)) return;
    if (!event.target.closest('a[data-contact-dialog]')) return;
    event.preventDefault();
    open(event.target.closest('a[data-contact-dialog]'));
  };

  const onDialogClose = () => {
    lenis?.start?.();
    const trigger = state.trigger;
    state.trigger = null;
    if (!trigger) return;
    try {
      trigger.focus({ preventScroll: true });
    } catch {
      trigger.focus();
    }
  };

  const onBlur = (event) => {
    const field = fieldConfig.find((item) => item.el === event.target);
    if (field) validateField(field);
  };

  const onInput = (event) => {
    const field = fieldConfig.find((item) => item.el === event.target);
    if (field && field.el.getAttribute('aria-invalid') === 'true') validateField(field);
  };

  // showModal() makes the rest of the page inert and owns Escape. This small
  // Tab wrap keeps headless Chromium inside the dialog at the last focusable.
  const onKeyDown = (event) => {
    if (event.key !== 'Tab' || !dialog.open) return;
    const selector = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusables = Array.from(dialog.querySelectorAll(selector))
      .filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!focusables.length) {
      event.preventDefault();
      dialog.focus();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (!dialog.contains(active)) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const sendMock = async () => {
    const delay = Math.max(0, Number(formConfig.mockDelayMs) || 0);
    await new Promise((resolve) => setTimeout(resolve, delay));
    if (forceFail) {
      setStatus('error', formConfig.errorMessage || 'Something went wrong. Please try again.');
      retryButton.focus();
      return;
    }
    setStatus('success', formConfig.successMessage || 'Thanks - your message has been received.');
  };

  const sendLive = async (endpoint) => {
    if (forceFail) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      setStatus('error', formConfig.errorMessage || 'Something went wrong. Please try again.');
      retryButton.focus();
      return;
    }
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.elements.name.value.trim(),
          email: form.elements.email.value.trim(),
          message: form.elements.message.value.trim(),
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setStatus('success', formConfig.successMessage || 'Thanks - your message has been received.');
    } catch {
      setStatus('error', formConfig.errorMessage || 'Something went wrong. Please try again.');
      retryButton.focus();
    }
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (state.status === 'sending') return;

    // A filled honeypot is a silent success: no validation, no delay, no send.
    if (honeypot?.value.trim()) {
      clearErrors();
      setStatus('success', formConfig.successMessage || 'Thanks - your message has been received.');
      return;
    }

    const invalid = fieldConfig
      .map((field) => ({ field, message: validateField(field) }))
      .find((entry) => entry.message);
    if (invalid) {
      invalid.field.el.focus();
      return;
    }

    setStatus('sending', 'Sending...');
    if (formConfig.mode === 'live') {
      const endpoint = String(formConfig.endpoint || '').trim();
      if (!endpoint) {
        setStatus('error', formConfig.errorMessage || 'Something went wrong. Please try again.');
        retryButton.focus();
        return;
      }
      await sendLive(endpoint);
      return;
    }
    await sendMock();
  };

  const onRetryClick = () => {
    if (form.requestSubmit) form.requestSubmit(submitButton);
    else form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  };

  triggers.forEach((trigger) => trigger.addEventListener('click', onTriggerClick));
  closeButton?.addEventListener('click', close);
  retryButton?.addEventListener('click', onRetryClick);
  dialog.addEventListener('close', onDialogClose);
  fieldConfig.forEach(({ el }) => {
    el.addEventListener('blur', onBlur);
    el.addEventListener('input', onInput);
    el.setAttribute('aria-describedby', el.getAttribute('aria-describedby') || '');
  });
  form.addEventListener('submit', onSubmit);
  dialog.addEventListener('keydown', onKeyDown);
  setStatus('idle');

  return {
    open,
    close,
    destroy() {
      triggers.forEach((trigger) => trigger.removeEventListener('click', onTriggerClick));
      closeButton?.removeEventListener('click', close);
      retryButton?.removeEventListener('click', onRetryClick);
      dialog.removeEventListener('close', onDialogClose);
      fieldConfig.forEach(({ el }) => {
        el.removeEventListener('blur', onBlur);
        el.removeEventListener('input', onInput);
      });
      form.removeEventListener('submit', onSubmit);
      dialog.removeEventListener('keydown', onKeyDown);
      if (dialog.open) dialog.close();
      lenis?.start?.();
    },
    get status() { return state.status; },
    get message() { return state.message; },
    get config() { return formConfig; },
  };
}
