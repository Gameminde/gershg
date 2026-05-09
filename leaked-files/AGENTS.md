# Aigun Project Instructions

This file is the handoff context for Codex agents working on this project. Read it before making changes.

## Project

- Local repo: `C:\Users\ruenh\OneDrive\Desktop\acg-faka`
- GitHub remote: `https://github.com/ruenh/client.git`
- Production server: `root@166.1.160.202`
- Production code path: `/var/www/ogchong` (historical disk path)
- Public domain: `https://aigun.online` (also `https://www.aigun.online`)
- Redeem subdomain: `https://key.aigun.online`
- Base project: PHP acg-faka / Chinese digital goods marketplace.
- Main goal: Chinese/English-facing digital goods store for **Aigun** with USDT as the primary payment method, plus Alipay later if a provider test succeeds.

## Communication

- The user writes in Russian and prefers direct, practical answers.
- Keep updates short. Do the work instead of giving long theoretical plans unless asked.
- If the chat is slow, reduce command count and avoid broad searches.
- Do not repeat secrets, tokens, API keys, merchant keys, or passwords in final answers.
- If a secret is needed in a new chat, ask the user to provide it again or read it from an existing local/server config if already present.

## Safety Boundaries

- Do not implement spam/mass-message userbot behavior. A normal opt-in Telegram notification bot for admin/order alerts is fine.
- Do not remove existing user changes unless explicitly asked.
- Do not commit plaintext secrets. Prefer environment variables or untracked local/server config for provider keys.
- Do not switch the public storefront to Russian. Russian translation is admin-only.

## Language Rules

- Public/user-facing pages stay Chinese by default unless the user explicitly asks otherwise.
- Checkout, payment, order lookup, item pages, redeem pages, and storefront text must be Chinese/English, not Russian.
- Admin pages keep original Chinese source text in templates/controllers.
- When adding or changing any admin UI text, add the Russian equivalent to `assets/admin/js/admin-ru.js` in the local `dictionary`.
- The admin `RU` checkbox must use only the local dictionary translator, never Google Translate or external widgets.
- New public UI elements should be Chinese by default. If the same element appears in admin UI, add its Russian admin dictionary translation at the same time.

## Deployment

The project was migrated away from Docker for production. Use bare-metal deploy.

Production stack:

- Nginx
- PHP 8.3 FPM
- MariaDB on `127.0.0.1:3306`
- Code in `/var/www/ogchong`

Deploy command:

```bash
ssh root@166.1.160.202 "cd /var/www/ogchong && bash deploy/server/deploy-bare.sh"
```

The deploy script should:

- fetch/reset to `origin/main`
- run `composer install --no-dev`
- write bare-metal DB config
- run seed scripts with `OGCHONG_DB_HOST=127.0.0.1`
- clear view cache
- fix permissions
- update cron
- reload PHP-FPM and Nginx

Important files:

- `deploy/server/deploy-bare.sh`
- `deploy/server/database-bare.php`
- `deploy/server/backup-bare.sh`
- `deploy/server/ogchong.online.bare.conf`
- `deploy/server/key.ogchong.online.bare.conf`

Backups from migration exist on the server:

- `/root/ogchong-migration-20260430-210324`
- `/root/ogchong-switch-20260430-213554`

Docker containers were stopped, not deleted. Do not go back to Docker unless the user explicitly asks for rollback.

## Current Git State Notes

Known unrelated untracked local files may exist:

- `config/terms`
- `router.local.php`

Ignore them unless the user specifically asks about them.

If another AI/tool changed the repo, inspect `git status`, `git diff`, and relevant files before editing. Do not blindly revert.

## Payments

### USDT

- USDT payment must remain enabled.
- Current USDT wallet is configured in `app/Pay/Bep20USDT/Config/Config.php`.
- Display prices as `$`, not yuan and not `USDT` in product cards.
- The customer payment page can say USDT/network names, but product prices should use `$`.
- Current supported USDT networks are in `app/Pay/Bep20USDT/Config/Config.php`.
- Auto-scan cron:

```cron
*/5 * * * * cd /var/www/ogchong && OGCHONG_DB_HOST=127.0.0.1 OGCHONG_DB_NAME=acgfaka OGCHONG_DB_USER=acgfaka OGCHONG_DB_PASSWORD=acgfaka_pass php deploy/server/usdt-auto-scan.php >> /var/log/ogchong-usdt-auto.log 2>&1 # ogchong-usdt-auto
```

### Alipay / 188Pay

The user wants Alipay because customers request it, but USDT must stay.

Provider candidate under test:

- 188Pay: `https://www.188pay.top`
- Dashboard docs URL from user: `https://www.188pay.top/dashboard/docs`
- Public Dujiao/EPay docs: `https://www.188pay.top/docs/dujiao-epay`
- Gateway from docs/user screenshot: `https://api2.188pay.top`
- API submit endpoint: `https://api2.188pay.top/submit.php`
- Alipay payment identifier mentioned in docs: `fiat_alipay`

Do not fully expose Alipay to customers until a small live test proves:

1. invoice creation works,
2. user can pay with Alipay,
3. callback reaches `aigun.online`,
4. order status updates correctly,
5. merchant balance can actually withdraw/settle to USDT.

First test should be a temporary 10 CNY Alipay test invoice, separate from real product checkout.

Implementation preference:

- Add Alipay as a separate payment method.
- Do not replace/remove the existing USDT plugin.
- If using EPay compatibility, add a small local `Epay` plugin implementation if missing.
- Keep merchant id/key out of committed source if possible.
- Callback must use the public production domain, not `127.0.0.1`.

## Telegram Notifications

Admin Telegram notifications were requested for:

- new order,
- paid order,
- payment verification error.

Tokens/chat IDs may already exist in local/server config or old chat context, but do not write them into `AGENTS.md` or repeat them in chat. If needed, ask the user to provide them again.

## Products

The storefront currently uses two Chong ChatGPT products.

Product 1:

- Title: `GPT 100刀pro5x月卡直充（chong渠道）`
- Homepage promo/best price: `$20`
- Detail tier prices:
  - 1 item: `$30`
  - 10 items: `$27.50`
  - 50 items: `$25.00`
  - 100 items: `$20.00`
- Total baseline stock: `5600`
- Sold baseline: `1271`
- Available shown: `4329`
- Cover: `/assets/common/images/products/chatgpt-chong-100-pro.svg?v=3`

Product 2:

- Title: `GPT 200刀pro20x月卡直充（chong渠道）`
- Homepage promo/best price: `$30`
- Detail tier prices:
  - 1 item: `$40`
  - 10 items: `$37.50`
  - 50 items: `$35.00`
  - 100 items: `$30.00`
- Total baseline stock: `2500`
- Sold baseline: `231`
- Available shown: `2269`
- Cover: `/assets/common/images/products/chatgpt-chong-200-pro.svg?v=1`

Source-of-truth/code areas used for these overrides:

- `app/Controller/User/Api/Index.php`
- `app/Controller/User/Index.php`
- `deploy/server/seed-chatgpt-chong.php`
- `deploy/server/seed-chatgpt-chong-200-pro.php`
- `assets/common/images/products/chatgpt-chong-100-pro.svg`
- `assets/common/images/products/chatgpt-chong-200-pro.svg`

If prices look wrong on the site:

- Check both API response and frontend rendering.
- Homepage should show the promo/best price with a fire badge.
- Detail page should show the selected unit price correctly based on quantity tiers.
- Avoid showing confusing duplicate text like `$30 $7.50 / 件` unless it is clearly labeled as bulk price.

## Product Description

Current product copy is Chinese and should stay Chinese. The CDK redeem URL should be:

```text
CDK兑换网址: https://key.aigun.online/
```

Do not include a duplicate backup URL pointing to the same site.

Remove old demo products/categories when they reappear.

## Redeem Center

Subdomain: `https://key.aigun.online`

Purpose:

- Customer enters a 16-character/random CDK from an order.
- Backend validates whether the code exists.
- If valid, current requested behavior is an infinite loading state.
- If invalid, show an invalid token/code message.

Customer-facing wording should avoid `Plus`/`Team` as the generic product category. Use wording like:

- `CDK`
- `Activation Code`
- `Redeem Code`
- Chinese equivalent: `兑换码` / `激活码`

Keep the page in **Aigun** design (light marketplace style), not the old dark sample design.

## Design

- Brand: **Aigun**.
- Logo/favicon: simple orange `AG` mark (SVG `og-logo.svg`), not anime face.
- Background: pleasant white with orange gradient rays at edges.
- Admin should use the same new background where applicable.
- Storefront cards should be clean, compact, Chinese marketplace style.
- Do not create marketing landing pages; show the usable marketplace first.
- Use generated/simple SVG product images when user has not provided real pictures.

## Notices

The storefront notice under `公告` should include:

```text
售后Tg客服
客服:@ogchong
客服上班时间：上午9:00-凌晨1:00
```

Seed script:

- `deploy/server/seed-site-notice.php`

## Google Analytics

Google Analytics measurement ID was provided earlier and may already be integrated. If analytics needs to be changed, ask for the measurement ID again or inspect existing templates/config.

Analytics purpose:

- traffic sources,
- popular pages/products,
- conversion behavior,
- checkout drop-off.

Do not overbuild analytics before payment/product flow is stable.

## Useful Commands

Local status:

```powershell
cd C:\Users\ruenh\OneDrive\Desktop\acg-faka
git status --short
git diff --stat
```

Push:

```powershell
git add <files>
git commit -m "message"
git push origin main
```

Deploy:

```powershell
ssh root@166.1.160.202 "cd /var/www/ogchong && bash deploy/server/deploy-bare.sh"
```

Quick production checks:

```powershell
curl.exe -I https://aigun.online
curl.exe -I https://www.aigun.online
curl.exe -I https://key.aigun.online
```

Server health:

```bash
systemctl status nginx --no-pager
systemctl status php8.3-fpm --no-pager
systemctl status mariadb --no-pager
tail -n 100 /var/log/nginx/aigun.online.error.log
tail -n 100 /var/log/nginx/key.aigun.online.error.log
tail -n 100 /var/log/ogchong-usdt-auto.log
```

## Current Pending Work

Highest priority:

1. Test 188Pay with a small 10 CNY Alipay invoice without touching existing USDT checkout.
2. If the test works, add Alipay as a second payment option on the site.
3. Verify callback and payout/withdrawal to USDT before exposing it to customers.

Other pending work:

- Finalize CDK validation behavior on `key.aigun.online`.
- Make sure every real paid order generates a random redeem code.
- Keep product card/detail stock and sold counts consistent.
- Keep checkout opening in a new page/tab as requested.
- Continue product/catalog filling later when user provides product list/assets.

## Preferred Working Style

- Read the relevant files before editing.
- Use `rg` for search.
- Use `apply_patch` for manual edits.
- Keep changes scoped.
- After frontend changes, verify the actual page visually if possible.
- After server changes, push and deploy with the bare-metal deploy script.
- When researching providers/payment docs, use current web sources and give links.
