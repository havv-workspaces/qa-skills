# Injected bugs (fixtures/app)

The sample app is a tiny shop: FE pages (`/`, `/cart`, `/login`, `/register`, `/account`) and a JSON API
(`/api/products`, `/api/cart`, `/api/register`, `/api/login`, `/api/reset`) in one Node server.
Each bug is a flag. Start the app with chosen bugs:

```
node fixtures/app/start.ts --port 4173 --bugs B01,B05     # or BUGS=all, BUGS=none (clean)
```

Golden checks (`fixtures/app/checks.ts`) assert the correct behaviour; `test/golden.spec.ts` proves that with
bug X on, check X (and only X) fails, and that the clean build raises none.

Reproduction below uses `<base>` = the URL printed by the start command. API calls assume `POST /api/reset` first.

### B01
- Kind: ui (FE). Cart badge does not update after Add to cart.
- Reproduce: open `/`, click "Add to cart" on the first product, look at the "Cart (n)" nav badge.
- Correct: badge shows `1` immediately. Bug: stays `0` until reload.

### B02
- Kind: logic (BE). Cart total ignores quantity.
- Reproduce: `POST /api/cart {productId:1, quantity:2}`, `POST /api/cart {productId:2, quantity:1}`, `GET /api/cart`.
- Correct: `total = 2*4999 + 2999 = 12997`. Bug: `total = 7998`. Also visible on `/cart`.

### B03
- Kind: validation (FE). Quantity below 1 shows no error message.
- Reproduce: on `/`, set the Keyboard quantity to `0`, click "Add to cart".
- Correct: an alert "Quantity must be at least 1" appears next to the product. Bug: no message (the API still rejects with 400).

### B04
- Kind: validation (BE). Register accepts passwords shorter than 8 characters.
- Reproduce: `POST /api/register {name:"Ann", email:"ann@example.com", password:"short"}`.
- Correct: 400 `{error:"password_too_short"}`. Bug: 201.

### B05
- Kind: a11y (FE). Search input has no accessible label.
- Reproduce: open `/`, query the accessibility tree / `getByLabel('Search products')`.
- Correct: the input is labelled "Search products". Bug: only a placeholder.

### B06
- Kind: a11y (FE). Product images have no alt text.
- Reproduce: open `/`, inspect `li.product img`.
- Correct: `alt` equals the product name. Bug: no `alt` attribute.

### B07
- Kind: navigation (FE). Cart nav link points to `/carts` (404).
- Reproduce: open `/`, click the "Cart" link in the nav.
- Correct: lands on `/cart` with heading "Your cart". Bug: 404 page.

### B08
- Kind: navigation (FE). Login redirects to `/` instead of `/account`.
- Reproduce: register via API, open `/login`, submit valid credentials.
- Correct: URL becomes `/account`, page says "Welcome, Ann". Bug: lands on `/`.

### B09
- Kind: api (BE). Products pagination ignores the page parameter.
- Reproduce: `GET /api/products?page=1` and `GET /api/products?page=2` (page size 3, 6 products).
- Correct: ids `[1,2,3]` then `[4,5,6]`. Bug: both pages return `[1,2,3]`.

### B10
- Kind: api (BE). Adding an unknown product returns 200 instead of 404.
- Reproduce: `POST /api/cart {productId:999, quantity:1}`.
- Correct: 404 `{error:"product_not_found"}`. Bug: 200 and a ghost "Unknown #999" line in the cart.

## Coverage by kind

ui 1 (B01), logic 1 (B02), validation 2 (B03 FE, B04 BE), a11y 2 (B05, B06), navigation 2 (B07, B08), api 2 (B09, B10).
FE-visible: B01 B03 B05 B06 B07 B08 (plus B02 on `/cart`). BE-only: B02 B04 B09 B10.
