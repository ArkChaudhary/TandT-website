import { test, expect } from '@playwright/test';

/** Phase 0: an empty list from the database means there are no products. */
test('deleted products do not come back from the saved list', async ({ page }) => {
  await page.route('**/*.supabase.co/**', (route) => route.fulfill({ json: [] }));
  await page.goto('/shop/');
  await expect(page.locator('[data-catalogue-empty]')).toBeVisible();
  await expect(page.locator('[data-product-grid] .product-card')).toHaveCount(0);
});
