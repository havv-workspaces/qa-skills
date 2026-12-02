// Tiny shop: HTML pages + JSON API in one Node http server. Bugs are toggled by a flag set.
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { renderPage } from './views.ts';

export interface Product {
  id: number;
  name: string;
  price: number; // cents
}

export const PRODUCTS: Product[] = [
  { id: 1, name: 'Keyboard', price: 4999 },
  { id: 2, name: 'Mouse', price: 2999 },
  { id: 3, name: 'Monitor', price: 15999 },
  { id: 4, name: 'Webcam', price: 5999 },
  { id: 5, name: 'Headset', price: 7999 },
  { id: 6, name: 'Dock', price: 12999 },
];
export const PAGE_SIZE = 3;

interface User {
  id: number;
  name: string;
  email: string;
  password: string;
}

export interface App {
  server: http.Server;
  url: string;
  bugs: Set<string>;
  close(): Promise<void>;
}

function send(res: http.ServerResponse, status: number, body: unknown, type = 'application/json') {
  res.writeHead(status, { 'content-type': `${type}; charset=utf-8` });
  res.end(type === 'application/json' ? JSON.stringify(body) : String(body));
}

async function readJson(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function startApp(opts: { bugs?: Set<string>; port?: number } = {}): Promise<App> {
  const bugs = opts.bugs ?? new Set<string>();
  const has = (id: string) => bugs.has(id);
  let cart: { productId: number; quantity: number }[] = [];
  let users: User[] = [];

  const cartView = () => {
    const lines = cart.map((l) => {
      const p = PRODUCTS.find((x) => x.id === l.productId);
      return {
        productId: l.productId,
        name: p ? p.name : `Unknown #${l.productId}`,
        price: p ? p.price : 0,
        quantity: l.quantity,
        subtotal: (p ? p.price : 0) * l.quantity,
      };
    });
    // B02: total ignores quantity
    const total = has('B02')
      ? lines.reduce((s, l) => s + l.price, 0)
      : lines.reduce((s, l) => s + l.subtotal, 0);
    return { lines, total, count: lines.reduce((s, l) => s + l.quantity, 0) };
  };

  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url ?? '/', 'http://localhost');
    const path = u.pathname;
    const method = req.method ?? 'GET';
    try {
      if (path === '/api/reset' && method === 'POST') {
        cart = [];
        users = [];
        return send(res, 200, { ok: true });
      }
      if (path === '/api/products' && method === 'GET') {
        const q = (u.searchParams.get('q') ?? '').toLowerCase();
        const all = PRODUCTS.filter((p) => p.name.toLowerCase().includes(q));
        const pageCount = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
        const page = Math.max(1, Number(u.searchParams.get('page') ?? '1') || 1);
        const effective = has('B09') ? 1 : page; // B09: page parameter ignored
        const items = all.slice((effective - 1) * PAGE_SIZE, effective * PAGE_SIZE);
        return send(res, 200, { items, page, pageCount });
      }
      if (path === '/api/cart' && method === 'GET') return send(res, 200, cartView());
      if (path === '/api/cart' && method === 'POST') {
        const b = await readJson(req);
        const productId = Number(b.productId);
        const quantity = Number(b.quantity ?? 1);
        if (!Number.isInteger(quantity) || quantity < 1) {
          return send(res, 400, { error: 'invalid_quantity' });
        }
        const known = PRODUCTS.some((p) => p.id === productId);
        if (!known && !has('B10')) return send(res, 404, { error: 'product_not_found' }); // B10: 200 instead
        const line = cart.find((l) => l.productId === productId);
        if (line) line.quantity += quantity;
        else cart.push({ productId, quantity });
        return send(res, 200, cartView());
      }
      if (path === '/api/register' && method === 'POST') {
        const b = await readJson(req);
        const name = String(b.name ?? '').trim();
        const email = String(b.email ?? '').trim();
        const password = String(b.password ?? '');
        if (!name) return send(res, 400, { error: 'name_required' });
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return send(res, 400, { error: 'invalid_email' });
        if (password.length < 8 && !has('B04')) return send(res, 400, { error: 'password_too_short' }); // B04
        if (users.some((x) => x.email === email)) return send(res, 409, { error: 'email_taken' });
        const user = { id: users.length + 1, name, email, password };
        users.push(user);
        return send(res, 201, { id: user.id, name });
      }
      if (path === '/api/login' && method === 'POST') {
        const b = await readJson(req);
        const user = users.find((x) => x.email === b.email && x.password === b.password);
        if (!user) return send(res, 401, { error: 'invalid_credentials' });
        return send(res, 200, { name: user.name });
      }
      const img = path.match(/^\/img\/(\d+)\.svg$/);
      if (img) {
        const hue = (Number(img[1]) * 55) % 360;
        return send(
          res,
          200,
          `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"><rect width="80" height="60" fill="hsl(${hue},60%,70%)"/></svg>`,
          'image/svg+xml',
        );
      }
      if (method === 'GET') {
        const html = renderPage(path, has);
        if (html) return send(res, 200, html, 'text/html');
        return send(res, 404, '<!doctype html><title>Not found</title><h1>Not found</h1>', 'text/html');
      }
      send(res, 404, { error: 'not_found' });
    } catch (e) {
      send(res, 500, { error: 'internal', detail: String(e) });
    }
  });

  await new Promise<void>((r) => server.listen(opts.port ?? 0, '127.0.0.1', r));
  const port = (server.address() as AddressInfo).port;
  return {
    server,
    url: `http://127.0.0.1:${port}`,
    bugs,
    close: () =>
      new Promise<void>((r) => {
        server.closeAllConnections();
        server.close(() => r());
      }),
  };
}
