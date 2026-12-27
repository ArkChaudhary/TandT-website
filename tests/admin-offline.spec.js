import { test, expect } from '@playwright/test';

/** Phase 0: the dashboard must not lock or sign out when the database is unreachable. */
const session = () => JSON.stringify({ access: 'a', refresh: 'r', expires: Date.now() + 3600e3 });
const fails = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tt-admin-fails') || '{"n":0}').n);
const signedIn = (page) => page.evaluate(() => Boolean(sessionStorage.getItem('tt-admin-session')));

// Leave the CAPTCHA off: it needs Cloudflare and is not what these tests cover.
test.beforeEach(({ page }) => page.route('**/config/extras.json', (route) => route.fulfill({ json: {} })));

async function signIn(page) {
  await page.getByLabel('Email').fill('owner@example.com');
  await page.getByLabel('Password').fill('secret');
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('a network error on sign-in is not counted, a wrong password is', async ({ page }) => {
  let offline = true;
  await page.route('**/*.supabase.co/**', (route) => (offline
    ? route.abort('internetdisconnected')
    : route.fulfill({ status: 400, json: { error_code: 'invalid_credentials', msg: 'Invalid login credentials' } })));
  await page.goto('/admin/');
  await signIn(page);
  await expect(page.locator('[data-login-error]')).toContainText('Cannot reach the database');
  expect(await fails(page)).toBe(0);
  offline = false;
  await signIn(page);
  await expect(page.locator('[data-login-error]')).toContainText('Invalid login credentials');
  expect(await fails(page)).toBe(1);
});

for (const [name, answer] of [
  ['the network is down', (route) => route.abort('internetdisconnected')],
  ['the database is paused', (route) => route.fulfill({ status: 540, json: { message: 'Project paused' } })],
]) {
  test(`stays signed in and offers Retry when ${name}`, async ({ page }) => {
    let offline = true;
    await page.addInitScript((value) => sessionStorage.setItem('tt-admin-session', value), session());
    await page.route('**/*.supabase.co/**', (route) => (offline ? answer(route) : route.fulfill({ json: [] })));
    await page.goto('/admin/');
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
    await expect(page.locator('[data-login-view]')).toBeHidden();
    expect(await signedIn(page)).toBe(true);
    offline = false;
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.locator('[data-app-view]')).toBeVisible();
  });
}

test('an expired session stays when the refresh cannot reach the database, and ends when rejected', async ({ page }) => {
  let rejected = false;
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      sessionStorage.setItem('tt-admin-session', JSON.stringify({ access: 'a', refresh: 'r', expires: 0 }));
    }
  });
  await page.route('**/*.supabase.co/**', (route) => (rejected
    ? route.fulfill({ status: 400, json: { error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' } })
    : route.abort('internetdisconnected')));
  await page.goto('/admin/');
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  expect(await signedIn(page)).toBe(true);
  rejected = true;
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.locator('[data-login-error]')).toContainText('expired');
  expect(await signedIn(page)).toBe(false);
});
