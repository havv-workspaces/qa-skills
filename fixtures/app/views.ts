// HTML pages with inline FE scripts. `has(id)` tells whether a bug is switched on.
type Has = (id: string) => boolean;

const layout = (title: string, body: string, has: Has) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title></head>
<body>
<header><nav aria-label="Main">
  <a href="/">Home</a>
  <a href="${has('B07') ? '/carts' : '/cart'}">Cart (<span id="cart-badge">0</span>)</a>
  <a href="/login">Login</a>
  <a href="/register">Register</a>
</nav></header>
<main>${body}</main>
<script>
const money = (c) => '$' + (c / 100).toFixed(2);
async function refreshBadge() {
  const r = await fetch('/api/cart');
  const c = await r.json();
  document.getElementById('cart-badge').textContent = String(c.count);
}
refreshBadge();
</script>
</body></html>`;

const home = (has: Has) =>
  layout(
    'Shop',
    `<h1>Products</h1>
${
  has('B05')
    ? '<input id="q" type="search" placeholder="Search">'
    : '<label for="q">Search products</label> <input id="q" type="search">'
}
<ul id="list"></ul>
<button id="prev" type="button">Previous</button> <button id="next" type="button">Next</button>
<span id="pageinfo"></span>
<script>
let page = 1;
const noAlt = ${has('B06')};
async function load() {
  const q = document.getElementById('q').value;
  const r = await fetch('/api/products?q=' + encodeURIComponent(q) + '&page=' + page);
  const d = await r.json();
  const list = document.getElementById('list');
  list.innerHTML = '';
  for (const p of d.items) {
    const li = document.createElement('li');
    li.className = 'product';
    li.innerHTML = '<img src="/img/' + p.id + '.svg" ' + (noAlt ? '' : 'alt="' + p.name + '" ') + 'width="80" height="60"> ' +
      '<span class="name">' + p.name + '</span> <span class="price">' + money(p.price) + '</span> ' +
      '<input class="qty" type="number" value="1" aria-label="Quantity for ' + p.name + '"> ' +
      '<button class="add" type="button">Add to cart</button><span class="err" role="alert"></span>';
    const qty = li.querySelector('.qty');
    const err = li.querySelector('.err');
    li.querySelector('.add').addEventListener('click', async () => {
      err.textContent = '';
      const n = Number(qty.value);
      if (!(n >= 1) && !${has('B03')}) { err.textContent = 'Quantity must be at least 1'; return; }
      const res = await fetch('/api/cart', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ productId: p.id, quantity: n }) });
      if (res.ok && !${has('B01')}) refreshBadge();
    });
    list.appendChild(li);
  }
  document.getElementById('pageinfo').textContent = 'Page ' + d.page + ' of ' + d.pageCount;
  document.getElementById('prev').disabled = page <= 1;
  document.getElementById('next').disabled = page >= d.pageCount;
}
document.getElementById('q').addEventListener('input', () => { page = 1; load(); });
document.getElementById('prev').addEventListener('click', () => { page--; load(); });
document.getElementById('next').addEventListener('click', () => { page++; load(); });
load();
</script>`,
    has,
  );

const cartPage = (has: Has) =>
  layout(
    'Cart',
    `<h1>Your cart</h1>
<table><tbody id="lines"></tbody></table>
<p>Total: <strong id="total">$0.00</strong></p>
<script>
(async () => {
  const c = await (await fetch('/api/cart')).json();
  document.getElementById('lines').innerHTML = c.lines.map((l) =>
    '<tr><td>' + l.name + '</td><td>x' + l.quantity + '</td><td>' + money(l.subtotal) + '</td></tr>').join('');
  document.getElementById('total').textContent = money(c.total);
})();
</script>`,
    has,
  );

const loginPage = (has: Has) =>
  layout(
    'Login',
    `<h1>Login</h1>
<form id="f">
  <label>Email <input name="email" type="email"></label>
  <label>Password <input name="password" type="password"></label>
  <button type="submit">Log in</button>
  <p id="msg" role="alert"></p>
</form>
<script>
document.getElementById('f').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: f.get('email'), password: f.get('password') }) });
  const d = await r.json();
  if (!r.ok) { document.getElementById('msg').textContent = 'Invalid email or password'; return; }
  sessionStorage.setItem('name', d.name);
  location.href = ${has('B08') ? "'/'" : "'/account'"};
});
</script>`,
    has,
  );

const registerPage = (has: Has) =>
  layout(
    'Register',
    `<h1>Register</h1>
<form id="f">
  <label>Name <input name="name"></label>
  <label>Email <input name="email" type="email"></label>
  <label>Password <input name="password" type="password"></label>
  <button type="submit">Register</button>
  <p id="msg" role="status"></p>
</form>
<script>
document.getElementById('f').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const r = await fetch('/api/register', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: f.get('name'), email: f.get('email'), password: f.get('password') }) });
  const d = await r.json();
  document.getElementById('msg').textContent = r.ok ? 'Registered' : 'Error: ' + d.error;
});
</script>`,
    has,
  );

const accountPage = (has: Has) =>
  layout(
    'Account',
    `<h1>Account</h1><p id="hello"></p>
<script>document.getElementById('hello').textContent = 'Welcome, ' + (sessionStorage.getItem('name') || 'guest');</script>`,
    has,
  );

export function renderPage(path: string, has: Has): string | null {
  switch (path) {
    case '/': return home(has);
    case '/cart': return cartPage(has);
    case '/login': return loginPage(has);
    case '/register': return registerPage(has);
    case '/account': return accountPage(has);
    default: return null;
  }
}
