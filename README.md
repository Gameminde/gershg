# Aigun Security Engagement — Full Report

**Program ID:** PRV-AIGUN-2026-004  
**Researcher:** Shadowdown  
**Date:** 2026-05-09  
**Targets:** `key.aigun.online` + `aigun.online`

---

## Executive Summary

Private security engagement against Aigun's CDK licensing and asset integrity infrastructure. This report documents all reconnaissance, injection testing, state machine bypass attempts, directory enumeration findings, and exposed files discovered during the engagement.

## Infrastructure

| Component | Detail |
|-----------|--------|
| Web Server | nginx/1.24.0 (Ubuntu) |
| CDN/WAF | Cloudflare |
| Backend | PHP (Laravel framework) |
| Database | MySQL (confirmed by SQLMap heuristics) |
| Admin Panel | `/admin/authentication/login` |

## Scope Tested

- `https://key.aigun.online/` — CDK activation center
- `https://aigun.online/item/5` — Item redemption interface

---

## Findings

### 1. Information Disclosure — Exposed Sensitive Files (Medium)

Dirsearch revealed multiple publicly accessible files that leak framework details, dependencies, and structure:

| File | Size | Risk |
|------|------|------|
| `/composer.json` | 1.4KB | Framework & dependency names |
| `/composer.lock` | 99KB | **Full dependency versions — enables CVE matching** |
| `/vendor/composer/installed.json` | 104KB | **Complete package inventory** |
| `/README.md` | 2.4KB | Project documentation |
| `/AGENTS.md` | 10.9KB | Agent configuration docs |
| `/robots.txt` | 3.4KB | Disallowed paths revealed |
| `/LICENSE` | 1KB | License info |
| `/index.php` | 13KB | Entry point source |

### 2. Admin Panel Exposed (Low-Medium)

`/admin` redirects to `/admin/authentication/login` — admin login page is publicly accessible. Combined with leaked dependency info, this could be targeted for credential attacks.

### 3. WAF Detection & Behavior Analysis (Informational)

- Cloudflare WAF detected by SQLMap
- WAF blocks SQL keywords (`UNION`, `SELECT`, `SLEEP`, `=`) in URL query parameters
- WAF returns `{"code":0,"msg":"The current session is not secure"}` for filtered requests
- Rate limiting kicks in at ~30 requests/endpoint (429 Too Many Requests)

### 4. CDK System Analysis (Informational)

Full state machine reverse-engineered from client JavaScript:

```
POST /api/redeem   {code}     → status: legacy|valid|queued
POST /api/json     {code, payload} → queue_position, queue_status  
POST /api/status   {code}     → waiting|finalizing|success
POST /api/activate {code}     → invalidates code (keepalive)
```

- CDK format: 16 uppercase alphanumeric characters
- Client normalizes: strips spaces/dashes, uppercases
- Server validates code hash before any DB interaction
- All endpoints gate on valid code — no state bypass possible

### 5. Commerce API Endpoints Mapped

```
POST /user/api/index/valuation     — Price calculation
POST /user/api/index/stock         — Stock check
POST /user/api/index/pay?itemId=   — Payment methods (Alipay, USDT)
POST /user/api/order/trade         — Create order
POST /user/api/index/card          — Card selection
POST /user/api/index/query         — Order lookup
POST /user/api/index/requestRefund — Refund request
POST /user/api/index/commodity     — Product listing/search
POST /user/api/authentication/login    — Login (captcha-gated)
POST /user/api/authentication/register — Registration
```

---

## Testing Performed

### Phase 1: Passive Reconnaissance
- **Tools:** gau, waybackurls, urlfinder, katana
- **Result:** 135 scoped endpoints, 44 API paths, 10 JS assets identified
- Passive archive sources returned 0 URLs (new domain)

### Phase 2: Raw Endpoint Probing (33 probes)
- Tested all endpoints with clean vs injected inputs
- Discovered pay endpoint shows differential behavior
- Content-Type: Server accepts both JSON and form-urlencoded

### Phase 3: Deep Injection (110 probes)
- Session-aware probing with real cookies
- Blind boolean testing on pay endpoint
- Commodity keyword injection
- Header injection (X-Forwarded-For, Referer, etc.)
- Valuation/trade body shape testing
- Query/refund tradeNo injection
- **Result:** Pay differential was WAF filtering, not SQLi

### Phase 4: Smart Injection with URL Encoding (50 probes)
- Properly URL-encoded blind boolean payloads
- categoryId integer injection
- CDK timing analysis (3 samples per input, 14 inputs)
- Login NoSQLi operator testing ($ne, $gt, $regex, $where, $or)
- **Result:** All endpoints parameterized, no timing variance on CDK

### Phase 5: CDK State Machine Bypass (99 probes)
- Out-of-order endpoint calls
- Forced status/queue_position parameters
- form-urlencoded vs JSON content-type comparison
- 16-char format-compliant SQL injection
- NoSQLi bracket notation (code[$ne], code[$gt], code[$regex])
- Parameter pollution (duplicate code params)
- NULL byte and newline injection
- Hidden endpoint discovery (/api/lookup, /api/admin, /api/keys, etc.)
- Random 16-char code spray (50 codes)
- **Result:** Every non-standard input returns identical `{"code":404,"msg":"Invalid CDK","data":[]}`

### Phase 6: SQLMap Automated Testing
- **Target 1:** `/user/api/index/pay?itemId=5` — Level 5, Risk 3, WAF tampers
  - Initial boolean-based blind detection on itemId → **false positive**
  - User-Agent injection test → **false positive**
  - 1516 rate-limited (429) responses during scan
- **Target 2:** `/api/redeem` — Instant 404, no testing possible
- **Target 3:** `/user/api/index/commodity` — Level 5 JSON body testing, all params

### Phase 7: Directory Enumeration (dirsearch)
- Full wordlist scan on both domains
- **key.aigun.online:** Minimal exposure (only known API paths)
- **aigun.online:** Multiple exposed files (see Finding #1)

---

## Defense Stack Assessment

1. **Cloudflare WAF** — Rate limiting + keyword filtering
2. **nginx 1.24.0** — Reverse proxy, 403 on dotfiles
3. **Server-side input validation** — Rejects SQL keywords in URL params
4. **Parameterized queries** — All tested endpoints show zero differential
5. **CDK hash-based lookup** — Fixed-time, no SQL context exposure
6. **CSRF protection** — Session validation on state-changing requests
7. **Captcha on auth** — Blocks automated login attempts
8. **Consistent error responses** — No information leakage in error messages

---

## Files in This Repository

```
├── README.md                    # This report
├── scripts/                     # All testing scripts
│   ├── aigun_inject.py          # Phase 2-3: Full injection probe
│   ├── aigun_probe_raw.py       # Phase 2: Raw response mapping
│   ├── aigun_deep_probe.py      # Phase 3: Session-aware deep probe
│   ├── aigun_phase3.py          # Phase 4: URL-encoded smart injection
│   └── aigun_cdk_bypass.py      # Phase 5: CDK state machine bypass
├── results/                     # All scan outputs
│   ├── raw_probe.json
│   ├── deep_probe_*.json
│   ├── phase3_results_*.json
│   ├── cdk_bypass_*.json
│   └── dirsearch-*.json
├── leaked-files/                # Exposed files from target
│   ├── composer.json
│   ├── composer.lock
│   ├── AGENTS.md
│   ├── README.md
│   ├── robots.txt
│   ├── vendor_composer_installed.json
│   └── index.php
└── recon/                       # Endpoint maps from reconnaissance
    ├── endpoint-summary.md
    ├── katana-endpoint-map.csv
    └── katana-apiish-endpoints.csv
```
