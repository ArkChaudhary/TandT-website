// Shared plain-primary-click rules for navigation and contact triggers.
export function isPlainAnchorClick(event) {
  return !event.defaultPrevented
    && event.button === 0
    && !event.metaKey
    && !event.ctrlKey
    && !event.shiftKey
    && !event.altKey;
}

import { buildLinks, makeReference, renderReceipt } from './receipt.js';
import { BRAND } from './brand.js';
import { getEnquiryItems } from './enquiry-list.js';

const DESCRIPTIONS = {
  name: 'Please enter your name.',
  email: 'Please enter a valid email address.',
  phone: 'Please enter a valid phone number.',
  contactMethod: 'Please enter an email address or a phone number.',
  message: 'Please enter at least 10 characters.',
  customerType: 'Please choose a customer type.',
  deliveryLocation: 'Please enter your delivery location.',
  products: 'Add at least one product with a whole-number quantity of 1 or more.',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?\d{7,15}$/;
const MAX_LINK_LENGTH = 1500;

function cleanPhone(value) {
  return String(value || '').replace(/[\s\-().]/g, '');
}

/**
 * Compose the plain-text enquiry message sent via WhatsApp, email or clipboard.
 * Product names and form values come only from what the visitor typed or from
 * the validated product catalogue.
 */
export function buildEnquiryMessage(form, { items = [], productMap = new Map() } = {}) {
  const value = (name) => String(form.elements[name]?.value || '').trim();
  const lines = [];
  const isBulk = form.dataset.form === 'bulk';
  lines.push(isBulk ? `Bulk pricing enquiry - ${BRAND}` : `Enquiry - ${BRAND}`);
  lines.push('');
  lines.push(`Name: ${value('name')}`);
  if (isBulk && value('businessName')) lines.push(`Business name: ${value('businessName')}`);
  if (isBulk && value('customerType')) lines.push(`Customer type: ${value('customerType')}`);
  if (value('email')) lines.push(`Email: ${value('email')}`);
  if (value('phone')) lines.push(`Phone: ${value('phone')}`);
  if (isBulk && value('deliveryLocation')) lines.push(`Delivery location: ${value('deliveryLocation')}`);
  if (items.length) {
    lines.push('');
    lines.push('Products:');
    for (const item of items) {
      const product = productMap.get(item.slug);
      const name = product?.name || item.slug;
      lines.push(`- ${item.quantity} x ${name}`);
    }
  }
  if (value('message')) {
    lines.push('');
    lines.push(value('message'));
  }
  if (isBulk && value('additionalDetails')) {
    lines.push('');
    lines.push(`Additional details: ${value('additionalDetails')}`);
  }
  return lines.join('\n');
}

function buildFormFields(form) {
  const fields = [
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
        return !trimmed || EMAIL_PATTERN.test(trimmed) ? '' : DESCRIPTIONS.email;
      },
    },
    {
      key: 'phone',
      el: form.elements.phone,
      error: form.querySelector('[data-error-for="phone"]'),
      validate: (value) => {
        const trimmed = cleanPhone(value);
        return !trimmed || PHONE_PATTERN.test(trimmed) ? '' : DESCRIPTIONS.phone;
      },
    },
  ];

  if (form.dataset.form === 'bulk') {
    fields.push(
      {
        key: 'customerType',
        el: form.elements.customerType,
        error: form.querySelector('[data-error-for="customerType"]'),
        validate: (value) => (value.trim() ? '' : DESCRIPTIONS.customerType),
      },
      {
        key: 'deliveryLocation',
        el: form.elements.deliveryLocation,
        error: form.querySelector('[data-error-for="deliveryLocation"]'),
        validate: (value) => (value.trim() ? '' : DESCRIPTIONS.deliveryLocation),
      }
    );
  } else {
    fields.push({
      key: 'message',
      el: form.elements.message,
      error: form.querySelector('[data-error-for="message"]'),
      validate: (value) => (value.trim().length >= 10 || getEnquiryItems().length ? '' : DESCRIPTIONS.message),
    });
  }
  return fields.filter((field) => field.el && field.error);
}

/**
 * Enquiry form controller.
 * - `handoff` (default): validate, then offer prefilled WhatsApp and email
 *   links; never claim the message was sent, and make no network requests.
 * - `live`: reserved for a future form service; POSTs JSON to form.endpoint.
 */
export function initContactForm({ config, products = [] } = {}) {
  const forms = Array.from(document.querySelectorAll('form[data-enquiry-form]'));
  if (!forms.length) return { destroy() {}, status: 'unavailable' };

  const productMap = new Map(products.map((product) => [product.slug, product]));
  const getItems = () => {
    if (!document.querySelector('[data-enquiry-rows]')) return getEnquiryItems();
    const raw = document.querySelector('[data-enquiry-rows]')
      ? Array.from(document.querySelectorAll('[data-enquiry-row]')).map((row) => ({
        slug: row.dataset.enquiryRow,
        quantity: Number(row.querySelector('[data-enquiry-qty]')?.value || 1),
      }))
      : [];
    return raw.filter((item) => Number.isInteger(item.quantity) && item.quantity >= 1);
  };
  const formConfig = config?.form || {};
  const mode = formConfig.mode === 'live' ? 'live' : 'handoff';
  const forceFail = new URLSearchParams(location.search).get('formfail') === '1';
  const state = { status: 'idle', message: '', links: null };

  const controllers = forms.map((form) => {
    const fields = buildFormFields(form);
    const emailEl = form.elements.email;
    const phoneEl = form.elements.phone;
    const methodError = form.querySelector('[data-error-for="contact-method"]');
    const productsError = form.querySelector('[data-error-for="products"]');
    const honeypot = form.elements.website;
    const submitButton = form.querySelector('[data-enquiry-submit]');
    const statusEl = form.querySelector('[data-enquiry-status]');
    const panel = form.parentElement?.querySelector('[data-handoff-panel]');
    const whatsappLink = panel?.querySelector('[data-whatsapp-link]');
    const emailLink = panel?.querySelector('[data-email-link]');
    const copyPanel = panel?.querySelector('[data-handoff-copy]');
    const copyButton = panel?.querySelector('[data-copy-message]');
    const copyStatus = panel?.querySelector('[data-copy-status]');
    const isBulk = form.dataset.form === 'bulk';

    const setStatus = (status, message = '') => {
      form.dataset.state = status;
      if (statusEl) statusEl.textContent = message;
      submitButton.disabled = status === 'sending';
      submitButton.textContent = status === 'sending' ? 'Preparing...' : 'Prepare enquiry';
      form.setAttribute('aria-busy', status === 'sending' ? 'true' : 'false');
      if (panel) panel.hidden = status !== 'handoff';
      state.status = status;
      state.message = message;
    };

    const clearErrors = () => {
      fields.forEach(({ el, error }) => {
        el.setAttribute('aria-invalid', 'false');
        error.textContent = '';
      });
      if (methodError) methodError.textContent = '';
      if (productsError) productsError.textContent = '';
      emailEl?.setAttribute('aria-invalid', 'false');
      phoneEl?.setAttribute('aria-invalid', 'false');
    };

    const validateField = (field) => {
      const message = field.validate(field.el.value);
      field.el.setAttribute('aria-invalid', message ? 'true' : 'false');
      field.error.textContent = message;
      return message;
    };

    const validate = () => {
      clearErrors();
      const errors = [];
      for (const field of fields) {
        const message = validateField(field);
        if (message) errors.push({ el: field.el, message });
      }
      const noContact = !String(emailEl?.value || '').trim() && !String(phoneEl?.value || '').trim();
      if (noContact && methodError) {
        methodError.textContent = DESCRIPTIONS.contactMethod;
        if (emailEl) {
          emailEl.setAttribute('aria-invalid', 'true');
          errors.push({ el: emailEl, message: DESCRIPTIONS.contactMethod });
        } else if (phoneEl) {
          phoneEl.setAttribute('aria-invalid', 'true');
          errors.push({ el: phoneEl, message: DESCRIPTIONS.contactMethod });
        }
      }
      if (isBulk && productsError) {
        const qtyInputs = Array.from(document.querySelectorAll('[data-enquiry-qty]'));
        const badQty = qtyInputs.find((input) => {
          const qty = Number(input.value);
          return !Number.isInteger(qty) || qty < 1;
        });
        if (!qtyInputs.length || badQty) {
          productsError.textContent = DESCRIPTIONS.products;
          errors.push({ el: badQty || form.querySelector('[data-enquiry-add-select]'), message: DESCRIPTIONS.products });
        } else {
          qtyInputs.forEach((input) => input.setAttribute('aria-invalid', 'false'));
        }
      }
      if (errors.length) errors[0].el?.focus();
      return errors.length === 0;
    };

    /** Bulk enquiries end in the same tear-off slip as shop orders. */
    const showSlip = () => {
      const reference = makeReference();
      const items = getItems();
      const message = `${buildEnquiryMessage(form, { items, productMap })}\nRef: ${reference}`;
      let slip = panel.querySelector('[data-slip]');
      if (!slip) {
        slip = document.createElement('div');
        slip.dataset.slip = '';
        panel.querySelector('[data-handoff-links]').before(slip);
      }
      panel.querySelector('[data-handoff-links]').hidden = true;
      if (copyPanel) copyPanel.hidden = true;
      renderReceipt(slip, {
        lines: items.map((item) => ({ text: `${item.quantity} x ${productMap.get(item.slug)?.name || item.slug}` })),
        reference,
        message,
        links: buildLinks(message, `Bulk pricing enquiry ${reference} - ${BRAND}`, config || {}),
      });
      setStatus('handoff', 'Your enquiry slip is ready. Tear it off, then press send in the app that opens.');
      slip.querySelector('[data-send]').focus();
    };

    const prepareHandoff = () => {
      if (isBulk && panel) return showSlip();
      const message = buildEnquiryMessage(form, { items: getItems(), productMap });
      const whatsapp = String(config?.whatsapp || '').replace(/\D/g, '');
      const email = String(config?.email || '').trim();
      const subject = isBulk ? `Bulk pricing enquiry - ${BRAND}` : `Enquiry - ${BRAND}`;
      const encoded = encodeURIComponent(message);
      const tooLong = encoded.length > MAX_LINK_LENGTH;
      const whatsappUrl = `https://wa.me/${whatsapp}?text=${encoded}`;
      const emailUrl = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encoded}`;
      state.links = { whatsappUrl, emailUrl, message, tooLong };

      if (whatsappLink) {
        whatsappLink.href = whatsappUrl;
        whatsappLink.hidden = tooLong || !whatsapp;
      }
      if (emailLink) {
        emailLink.href = emailUrl;
        emailLink.hidden = tooLong || !email;
      }
      if (copyPanel) copyPanel.hidden = !tooLong;
      if (copyStatus) copyStatus.textContent = '';

      setStatus('handoff', tooLong
        ? 'Your enquiry is ready. Copy the message below, then paste it into WhatsApp or email and press send.'
        : 'Your enquiry is ready. Choose WhatsApp or email below, then press send in the app that opens.');
      panel?.querySelector('[data-handoff-links] a:not([hidden])')?.focus();
    };

    const sendLive = async () => {
      const endpoint = String(formConfig.endpoint || '').trim();
      if (forceFail || !endpoint) {
        setStatus('error', formConfig.errorMessage || 'Something went wrong. Please try again.');
        return;
      }
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            form: form.dataset.form,
            name: form.elements.name.value.trim(),
            email: form.elements.email?.value.trim() || '',
            phone: form.elements.phone?.value.trim() || '',
            message: form.elements.message?.value.trim() || '',
            products: getItems(),
          }),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        setStatus('success', formConfig.successMessage || 'Thank you. We have received your enquiry.');
      } catch {
        setStatus('error', formConfig.errorMessage || 'Something went wrong. Please try again.');
      }
    };

    const onSubmit = async (event) => {
      event.preventDefault();
      if (state.status === 'sending') return;
      // Filled honeypot: silent no-op, no validation, no links, no request.
      if (honeypot?.value.trim()) {
        clearErrors();
        return;
      }
      if (!validate()) {
        setStatus('idle');
        return;
      }
      if (mode === 'live') {
        setStatus('sending', 'Sending...');
        await sendLive();
        return;
      }
      prepareHandoff();
    };

    const onBlur = (event) => {
      const field = fields.find((item) => item.el === event.target);
      if (field) validateField(field);
    };

    const onListChange = () => {
      if (form.dataset.state === 'handoff') setStatus('idle');
    };
    document.addEventListener('enquiry:updated', onListChange);

    const onInput = (event) => {
      onListChange();
      const field = fields.find((item) => item.el === event.target);
      if (field && field.el.getAttribute('aria-invalid') === 'true') validateField(field);
      if (methodError && (event.target === emailEl || event.target === phoneEl)) {
        if (String(emailEl.value).trim() || String(phoneEl.value).trim()) {
          methodError.textContent = '';
          emailEl?.setAttribute('aria-invalid', 'false');
          phoneEl?.setAttribute('aria-invalid', 'false');
        }
      }
    };

    const onCopyClick = async () => {
      const text = state.links?.message || '';
      try {
        await navigator.clipboard.writeText(text);
        if (copyStatus) copyStatus.textContent = 'Message copied. Paste it into WhatsApp or email and press send.';
      } catch {
        const helper = document.createElement('textarea');
        helper.value = text;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        try {
          document.execCommand('copy');
          if (copyStatus) copyStatus.textContent = 'Message copied. Paste it into WhatsApp or email and press send.';
        } catch {
          if (copyStatus) copyStatus.textContent = 'Copy failed. Select the message and copy it manually.';
        }
        helper.remove();
      }
    };

    form.addEventListener('submit', onSubmit);
    form.addEventListener('input', onInput);
    fields.forEach(({ el }) => el.addEventListener('blur', onBlur));
    copyButton?.addEventListener('click', onCopyClick);
    setStatus('idle');

    return { form, setStatus, destroy() {
      form.removeEventListener('submit', onSubmit);
      form.removeEventListener('input', onInput);
      document.removeEventListener('enquiry:updated', onListChange);
      fields.forEach(({ el }) => el.removeEventListener('blur', onBlur));
      copyButton?.removeEventListener('click', onCopyClick);
    } };
  });

  // Prefill contact message from a valid ?product=<slug> link.
  const requestedSlug = new URLSearchParams(location.search).get('product');
  const prefillForm = forms.find((form) => form.dataset.form === 'contact');
  const messageEl = prefillForm?.elements.message;
  if (messageEl && !messageEl.value && requestedSlug && productMap.has(requestedSlug)) {
    messageEl.value = `I would like to enquire about ${productMap.get(requestedSlug).name}.`;
    const hidden = prefillForm.querySelector('[data-prefill-product]');
    if (hidden) hidden.value = requestedSlug;
  }

  const onProductsUpdated = (event) => {
    productMap.clear();
    for (const product of event.detail?.products || []) {
      productMap.set(product.slug, product);
    }
    if (requestedSlug && messageEl && !messageEl.value && productMap.has(requestedSlug)) {
      messageEl.value = `I would like to enquire about ${productMap.get(requestedSlug).name}.`;
    }
  };
  document.addEventListener('products:updated', onProductsUpdated);

  return {
    destroy() {
      controllers.forEach((controller) => controller.destroy());
      document.removeEventListener('products:updated', onProductsUpdated);
    },
    get status() { return state.status; },
    get message() { return state.message; },
    get links() { return state.links; },
    get config() { return { ...formConfig, mode }; },
  };
}
