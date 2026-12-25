/** CAPTCHA and a cooldown for the admin sign-in form. */
const KEY = 'tt-admin-fails';
const MAX = 5;
const WAIT = 15 * 60 * 1000;
let token = '';
let widget;
let enabled = false;

const state = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { n: 0, until: 0 }; } catch { return { n: 0, until: 0 }; } };
export function checkLock() {
  const left = state().until - Date.now();
  if (left > 0) throw new Error(`Too many attempts. Try again in ${Math.ceil(left / 60000)} minutes.`);
  if (enabled && !token) throw new Error('Please complete the verification first.');
}
export function recordFailure() {
  const n = state().n + 1;
  localStorage.setItem(KEY, JSON.stringify(n >= MAX ? { n: 0, until: Date.now() + WAIT } : { n, until: 0 }));
}
export function clearFailures() {
  localStorage.removeItem(KEY);
  localStorage.setItem('tt-no-track', '1'); // leave the owner out of analytics
}
export const captchaBody = () => (token ? { gotrue_meta_security: { captcha_token: token } } : {});
export function resetCaptcha() { token = ''; if (widget !== undefined) window.turnstile?.reset(widget); }

const { turnstileSiteKey } = await fetch('/config/extras.json').then((r) => r.json()).catch(() => ({}));
if (turnstileSiteKey) {
  enabled = true;
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.onload = () => {
    widget = window.turnstile.render('[data-captcha]', {
      sitekey: turnstileSiteKey,
      callback: (value) => { token = value; },
      'expired-callback': () => { token = ''; },
    });
  };
  document.head.appendChild(script);
}
