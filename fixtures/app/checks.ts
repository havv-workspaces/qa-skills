// Golden checks: one per injected bug. Each asserts the CORRECT behaviour, so it passes on the clean build
// and fails when (only) its bug is on. See docs/bugs.md.
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export interface Ctx {
  page: Page;
  request: APIRequestContext;
  base: string;
}

const reset = (c: Ctx) => c.request.post(`${c.base}/api/reset`);
const addToCart = (c: Ctx, productId: number, quantity: number) =>
  c.request.post(`${c.base}/api/cart`, { data: { productId, quantity } });

export const CHECKS: Record<string, (c: Ctx) => Promise<void>> = {
  async B01(c) {
    await reset(c);
    await c.page.goto(`${c.base}/`);
    await c.page.locator('li.product').first().getByRole('button', { name: 'Add to cart' }).click();
    await expect(c.page.locator('#cart-badge')).toHaveText('1', { timeout: 1500 });
  },
  async B02(c) {
    await reset(c);
    await addToCart(c, 1, 2);
    await addToCart(c, 2, 1);
    const cart = await (await c.request.get(`${c.base}/api/cart`)).json();
    expect(cart.total).toBe(2 * 4999 + 2999);
  },
  async B03(c) {
    await reset(c);
    await c.page.goto(`${c.base}/`);
    const item = c.page.locator('li.product').first();
    await item.getByLabel('Quantity for Keyboard').fill('0');
    await item.getByRole('button', { name: 'Add to cart' }).click();
    await expect(item.getByRole('alert')).toHaveText('Quantity must be at least 1', { timeout: 1500 });
  },
  async B04(c) {
    await reset(c);
    const r = await c.request.post(`${c.base}/api/register`, {
      data: { name: 'Ann', email: 'ann@example.com', password: 'short' },
    });
    expect(r.status()).toBe(400);
    expect(await r.json()).toEqual({ error: 'password_too_short' });
  },
  async B05(c) {
    await c.page.goto(`${c.base}/`);
    await expect(c.page.getByLabel('Search products')).toBeVisible({ timeout: 1500 });
  },
  async B06(c) {
    await c.page.goto(`${c.base}/`);
    await expect(c.page.locator('li.product img').first()).toBeVisible({ timeout: 1500 });
    const pairs = await c.page.locator('li.product').evaluateAll((els) =>
      els.map((el) => ({
        alt: el.querySelector('img')?.getAttribute('alt') ?? '',
        name: el.querySelector('.name')?.textContent ?? '',
      })),
    );
    expect(pairs.length).toBeGreaterThan(0);
    for (const p of pairs) expect(p.alt).toBe(p.name);
  },
  async B07(c) {
    await c.page.goto(`${c.base}/`);
    await c.page.getByRole('link', { name: /^Cart/ }).click();
    await expect(c.page).toHaveURL(/\/cart$/, { timeout: 1500 });
    await expect(c.page.getByRole('heading', { name: 'Your cart' })).toBeVisible({ timeout: 1500 });
  },
  async B08(c) {
    await reset(c);
    await c.request.post(`${c.base}/api/register`, {
      data: { name: 'Ann', email: 'ann@example.com', password: 'longenough1' },
    });
    await c.page.goto(`${c.base}/login`);
    await c.page.getByLabel('Email').fill('ann@example.com');
    await c.page.getByLabel('Password').fill('longenough1');
    await c.page.getByRole('button', { name: 'Log in' }).click();
    await expect(c.page).toHaveURL(/\/account$/, { timeout: 1500 });
    await expect(c.page.getByText('Welcome, Ann')).toBeVisible({ timeout: 1500 });
  },
  async B09(c) {
    const p1 = await (await c.request.get(`${c.base}/api/products?page=1`)).json();
    const p2 = await (await c.request.get(`${c.base}/api/products?page=2`)).json();
    expect(p1.items.map((i: { id: number }) => i.id)).toEqual([1, 2, 3]);
    expect(p2.items.map((i: { id: number }) => i.id)).toEqual([4, 5, 6]);
  },
  async B10(c) {
    await reset(c);
    const r = await addToCart(c, 999, 1);
    expect(r.status()).toBe(404);
  },
};
