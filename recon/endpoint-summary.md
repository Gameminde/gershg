# Aigun Recon Endpoint Summary

Run date: 2026-05-09
Research header used: `X-Intigriti-Research: Shadowdown`

## Scope Touched

- `https://key.aigun.online/`
- `https://aigun.online/item/5`

## Tools Used

- `gau`
- `waybackurls`
- `urlfinder`
- `katana`
- Playwright runtime request capture

## Output Files

- `all-passive-scoped-urls.txt`
- `katana-active.jsonl`
- `katana-endpoint-map.csv`
- `katana-endpoint-map.json`
- `katana-apiish-endpoints.csv`
- `katana-js-endpoints.csv`
- `assets/key-root.html`
- `assets/aigun-item-5.html`
- `assets/item.js`
- `assets/index.js`
- `assets/query.js`
- `assets/login.js`
- `assets/register.js`
- `assets/_index.js`

## Passive Results

Archive/passive sources returned no scoped URLs for `aigun.online` or `key.aigun.online`.

## Key Licensing Gateway

Base page:

- `GET https://key.aigun.online/` -> `200 text/html`

Client-side API paths from `assets/key-root.html`:

| Method | Path | Body keys | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/redeem` | `code` | Initial CDK validation. Client requires normalized 16-char code. |
| `POST` | `/api/json` | `code`, `payload` | Submit JSON payload after CDK is accepted. |
| `POST` | `/api/status` | `code` | Poll activation queue/status. |
| `POST` | `/api/activate` | `code` | Called via `keepalive` after queue status becomes `success`; appears to invalidate/activate the code. |

Observed client statuses:

- `legacy`
- `valid`
- `queued`
- `waiting`
- `finalizing`
- `success`

No forms were submitted during recon.

## Item 5 Redemption Interface

Page:

- `GET https://aigun.online/item/5` -> `200 text/html; charset=utf-8`

Runtime XHR on page load:

| Method | Endpoint | Status | Notes |
| --- | --- | --- | --- |
| `POST` | `/user/api/index/valuation` | `200` | Calculates price from page form state. |
| `POST` | `/user/api/index/stock` | `200` | Checks stock state. |
| `POST` | `/user/api/index/pay?itemId=5` | `200` | Lists payment methods. |

Static client API paths from JavaScript:

| Method | Endpoint | Body/query keys visible in JS | Notes |
| --- | --- | --- | --- |
| `GET/POST via util.get` | `/user/api/index/data` | none visible | Category list. |
| `GET/POST via util.get` | `/user/api/index/commodity` | `keywords`, `limit`, `page`, `categoryId` | Commodity list/search. |
| `POST` | `/user/api/index/valuation` | page form state | Price calculation. |
| `POST` | `/user/api/index/stock` | page form state | Stock calculation. |
| `POST` | `/user/api/index/pay?itemId=5` | `itemId` query | Payment methods. |
| `POST` | `/user/api/order/trade` | page form state, `pay_id` | Creates trade/order after payment click. Not invoked. |
| `POST` | `/user/api/index/card` | page form state | Optional card selection table. Not invoked. |
| `POST` | `/user/api/index/query` | `keywords`, `page`, `limit` | Order lookup. Not invoked. |
| `POST` | `/user/api/index/requestRefund` | `tradeNo` | Refund request. Not invoked. |
| `POST` | `/user/api/authentication/login` | login form data | Login. Not invoked. |
| `POST` | `/user/api/authentication/register` | register form data | Registration. Not invoked. |
| `POST` | `/user/api/authentication/emailRegisterCaptcha` | email captcha form data | Not invoked. |
| `POST` | `/user/api/authentication/phoneRegisterCaptcha` | phone captcha form data | Not invoked. |

Other observed endpoints:

- `GET /user/captcha/image?action=trade`
- `GET /user/authentication/register`
- `GET /user/authentication/emailForget`
- `GET /user/index/query`
- `GET /user/index/query?tradeNo=`

## Suggested Next Tests

1. CDK state machine with a researcher-owned test code only:
   - invalid format vs 16-char invalid code
   - `/api/redeem` response shape
   - `/api/status` before and after `/api/json`
   - replay of `/api/json` with same code

2. Item state and IDOR:
   - compare `/user/api/index/pay?itemId=5` against other visible item IDs only if in scope
   - inspect whether `card_id`, `pay_id`, quantity, or SKU fields are server-bound

3. Race candidates:
   - `/api/redeem`
   - `/api/json`
   - `/user/api/order/trade`
   - `/user/api/index/requestRefund`

4. Injection candidates after endpoint behavior is mapped:
   - `code`
   - `payload`
   - `keywords`
   - `tradeNo`
   - `itemId`
   - `card_id`
   - `pay_id`
