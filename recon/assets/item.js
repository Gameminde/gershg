!function () {
    const _item = getVar("_var_item");
    let _price = 0, _available = false;
    const $vstack = $(`.vstack`), $cashPay = $(`.cash-pay`);

    function _getPostData() {
        let post = util.arrayToObject($vstack.serializeArray());
        post["item_id"] = _item.id;

        if (!util.isEmptyOrNotJson(_item?.config?.category)) {
            //商品分类
            post["race"] = $(`.switch-race.is-primary`).data("sku");
        }

        //获取SKU
        if (!util.isEmptyOrNotJson(_item?.config?.sku)) {
            for (const name in _item?.config?.sku) {
                const $sku = $(`.switch-sku[data-sku="${name}"].is-primary`);
                post["sku"] = post["sku"] || {};
                post["sku"][name] = $sku.data("value");
            }
        }

        return post;
    }

    //算盘
    function _getQty() {
        return Math.max(1, Number($(`input[name=num]`).val()) || 1);
    }

    function _formatUnitPrice(totalPrice) {
        const unitPrice = Number(totalPrice) / _getQty();
        return String(Math.round(unitPrice));
    }

    function _formatCny(value) {
        const price = Number(value);
        if (!Number.isFinite(price)) {
            return value;
        }
        return String(Math.round(price));
    }

    function _getBestWholesaleTier() {
        if (util.isEmptyOrNotJson(_item?.config?.wholesale)) {
            return null;
        }

        let best = null;
        for (const min in _item.config.wholesale) {
            const price = Number(_item.config.wholesale[min]);
            if (!Number.isFinite(price)) {
                continue;
            }
            if (!best || price < best.price) {
                best = {min: Number(min), price};
            }
        }
        return best;
    }

    function _RenderBestPriceBadge() {
        const best = _getBestWholesaleTier();
        const $badge = $(`.best-price-fire`);
        if (!best) {
            $badge.hide();
            return;
        }

        $badge.html(`${best.min}件起 <span>¥${_formatCny(best.price)} / 件</span>`).show();
    }

    function _Abacus(error = null) {
        //商品默认价格
        const $price = $(`.abacus .price`);
        //远程加载价格
        $price.html(`<i class="fa-duotone fa-regular fa-spinner-third icon-spin fs-6"></i>`);

        util.post({
            url: "/user/api/index/valuation",
            data: _getPostData(),
            done: res => {
                const unitPrice = _formatUnitPrice(res.data.price);
                const best = _getBestWholesaleTier();
                const isBestPrice = best && Number(unitPrice) <= Number(best.price);
                $price
                    .toggleClass('price-fire', isBestPrice)
                    .html(`${isBestPrice ? '<span class="price-fire-icon">&#128293;</span>' : ''}<span class="unit">¥</span>${unitPrice} <span class="unit-price-label">/ 件</span>`);
                _price = res.data.price;
                _available = true;
            },
            loader: false,
            error: d => {
                typeof error === "function" && error(d);
                const unitPrice = _formatUnitPrice(_price);
                const best = _getBestWholesaleTier();
                const isBestPrice = best && Number(unitPrice) <= Number(best.price);
                $price
                    .toggleClass('price-fire', isBestPrice)
                    .html(`${isBestPrice ? '<span class="price-fire-icon">&#128293;</span>' : ''}<span class="unit">¥</span>${unitPrice} <span class="unit-price-label">/ 件</span>`);
            }
        });

        _SetWholesaleMsg();
    }

    function _SnapUp() {
        if (_item.seckill_status != 1) {
            return;
        }

        //抢购逻辑
        const $snapUp = $(`.snap-up`);

        const startTime = _item.seckill_start_time;
        const endTime = _item.seckill_end_time;

        util.timer(() => {
            return new Promise(resolve => {
                const now = new Date().getTime();

                if (new Date(startTime).getTime() > now) {
                    //未开始
                    const t = format.expireTime(startTime);
                    t && $snapUp.addClass("badge-soft-info").html(`离抢购开始还剩${t}`);
                    resolve(true);
                } else if (new Date(endTime).getTime() > now) {
                    //已开始
                    const t = format.expireTime(endTime);
                    t && $snapUp.removeClass("badge-soft-info").addClass("badge-soft-primary").html(`抢购结束还剩${t}`);
                    resolve(true);
                } else {
                    //已结束
                    $snapUp.removeClass("badge-soft-success").addClass("badge-soft-muted").html(`抢购已结束`);
                    $cashPay.fadeOut(150);
                    resolve(false);
                }
                $snapUp.show();
            });
        }, 1000, true)
    }

    function _Coupon() {
        $(`.vstack input[name=coupon]`).change(function () {
            _Abacus(d => {
                message.error(d.msg);
                $(this).val("");
            });
        });
    }


    function _SwitchRace() {
        const $switchRace = $(`.switch-race`);

        $switchRace.click(function () {
            $switchRace.removeClass("is-primary");
            $(this).addClass("is-primary");
            _Abacus();
            _GetStock();
        });
    }

    function _SwitchSku() {
        if (!util.isEmptyOrNotJson(_item?.config?.sku)) {
            for (const name in _item?.config?.sku) {
                const $sku = $(`.switch-sku[data-sku="${name}"]`);
                $sku.click(function () {
                    $sku.removeClass("is-primary");
                    $(this).addClass("is-primary");
                    _Abacus();
                    _GetStock();
                });
            }
        }
    }

    function _ChangeNum() {
        const $input = $(`input[name=num]`);

        $input.on('change', function () {
            if (_item.minimum > 0 && $(this).val() < _item.minimum) {
                $(this).val(_item.minimum);
            }
            if (_item.maximum > 0 && $(this).val() > _item.maximum) {
                $(this).val(_item.maximum);
            }

            _Abacus();
            _HighlightWholesaleTier();
        });

        $(`.change-num-sub`).click(function () {
            $input.val(Math.max(1, (+$input.val() || 1) - 1)).trigger('change');
        });

        $(`.change-num-add`).click(function () {
            $input.val(Math.max(1, (+$input.val() || 1) + 1)).trigger('change');
        });
    }

    function _SetWholesaleMsg() {
        const $qtyGroup = $(`.qty-group`);
        $(`.wholesale-table`).remove();
        const html = `<table class="table wholesale-table mt-2 mb-0"><thead><tr><th scope="col">起批数量</th><th scope="col">单价</th></tr></thead><tbody>[body]</tbody></table>`;
        if (!util.isEmptyOrNotJson(_item?.config?.category)) {
            const sku = $(`.switch-race.is-primary`).data('sku');
            //分类批发
            if (_item?.config?.category_wholesale?.hasOwnProperty(sku)) {
                let body = ``;
                for (const k in _item.config.category_wholesale[sku]) {
                    body += `<tr data-min="${k}"><td>${k} 件起</td><td>¥${_formatCny(_item.config.category_wholesale[sku][k])} / 件</td></tr>`;
                }
                $qtyGroup.after(html.replace("[body]", body));
                _HighlightWholesaleTier();
            }
            return;
        }

        if (!util.isEmptyOrNotJson(_item?.config?.wholesale)) {
            let body = ``;
            for (const k in _item.config.wholesale) {
                const unitPrice = _formatCny(_item.config.wholesale[k]);
                const bestTier = _getBestWholesaleTier();
                const fire = bestTier && Number(unitPrice) <= Number(bestTier.price) ? '<span class="price-fire-icon">&#128293;</span>' : '';
                body += `<tr data-min="${k}"><td>${k} 件起</td><td>${fire}¥${unitPrice} / 件</td></tr>`;
            }
            $qtyGroup.after(html.replace("[body]", body));
            _HighlightWholesaleTier();
        }
    }

    function _HighlightWholesaleTier() {
        const qty = Number($(`input[name=num]`).val()) || 1;
        let active = null;
        $(`.wholesale-table tbody tr`).each(function () {
            const min = Number($(this).data('min')) || 0;
            $(this).removeClass('active-tier');
            if (qty >= min && (!active || min > Number(active.data('min')))) {
                active = $(this);
            }
        });
        active && active.addClass('active-tier');
    }

    function _GetStock() {
        const $itemStock = $(`.item-stock`);
        util.post({
            url: "/user/api/index/stock",
            data: _getPostData(),
            done: res => {
                if (res.data.stock_state <= 0) {
                    $cashPay.fadeOut(150);
                    $itemStock.removeClass("badge-soft-success").addClass("badge-soft-danger").html(`已售罄`);
                    return;
                }
                
                $itemStock.removeClass("badge-soft-danger").addClass('badge-soft-success').html(`库存 ${res.data.stock}`);
                $cashPay.fadeIn(150);
            },
            loader: false
        });
    }

    function _CaptchaRefresh() {
        const baseSrc = '/user/captcha/image?action=trade';
        $('.captcha-img').attr('src', baseSrc + '&_t=' + Date.now());
    }

    function _RegisterCaptchaRefresh() {
        $('.captcha-img').click(() => {
            _CaptchaRefresh();
        });
    }


    function _SetPayList() {
        const $payList = $(`.pay-list`);
        util.post({
            url: `/user/api/index/pay?itemId=${_item.id}`,
            done: res => {
                res.data.forEach(item => {
                    const saleClass = item.handle === 'Bep20USDT' ? ' pay-usdt-sale' : '';
                    const isAlipayDisabled = item.disabled || item.handle === 'Epay' || /Alipay/i.test(item.name || '');
                    const disabledClass = isAlipayDisabled ? ' pay-disabled' : '';
                    const disabledAttrs = isAlipayDisabled ? ' aria-disabled="true" title="Temporarily unavailable"' : '';
                    $payList.append(`<a class="pay${saleClass}${disabledClass}" data-id="${item.id}" data-handle="${item.handle}"${disabledAttrs}><img src="${item.icon}"><span>${item.name}</span></a>`);
                });
            },
            loader: false
        });

        $(document).on("click", `.pay-list .pay`, function () {
            if ($(this).hasClass('pay-disabled')) {
                message.error('Alipay is temporarily unavailable. Please use USDT.');
                return;
            }

            let post = _getPostData();
            post["pay_id"] = $(this).data("id");
            const paymentWindow = post["pay_id"] == 1 ? null : window.open('about:blank', '_blank');
            util.post("/user/api/order/trade", post, res => {
                if (post["pay_id"] == 1) {
                    //余额购买，直接反馈
                    treasure.show(res.data.tradeNo, res.data.secret);
                    return;
                }

                if (paymentWindow) {
                    paymentWindow.location.href = res.data.url;
                    return;
                }
                window.open(res.data.url, '_blank');
            }, error => {
                if (paymentWindow) {
                    paymentWindow.close();
                }
                message.error(error.msg);
                _CaptchaRefresh();
            });
        });
    }

    function _OptionalCard() {
        const $OptionalCard = $(`.optional-card`);
        let table;


        $OptionalCard.click(() => {
            component.popup({
                submit: (data, index) => {
                    const selections = table.getSelections();
                    if (selections.length == 0) {
                        $(`input[name=card_id]`).val("");
                        $OptionalCard.html(`未自选,将随机发货`);
                    } else {
                        const draftPremium = selections[0].draft_premium > 0 ? selections[0].draft_premium : _item.draft_premium;

                        $OptionalCard.html(`${draftPremium > 0 ? `<span class="text-primary me-1">« ¥${draftPremium} »</span> ` : ''}${selections[0].draft}`);
                        $(`input[name=card_id]`).val(selections[0].id);
                    }

                    layer.close(index);
                    _Abacus();
                },
                tab: [
                    {
                        name: `<i class="fa-duotone fa-regular fa-list-radio"></i> 自助选号`,
                        form: [
                            {
                                name: "sku",
                                type: "custom",
                                complete: (popup, dom) => {
                                    const where = _getPostData();
                                    dom.html(`<div class="mcy-card"><table id="shop-selection-table"></table></div>`);
                                    table = new Table("/user/api/index/card", dom.find('#shop-selection-table'));
                                    table.setPagination(10, [10, 20, 30]);
                                    table.setColumns([
                                        {checkbox: true},
                                        {field: 'draft', title: '剧透内容'},
                                        {
                                            field: 'draft_premium', title: '溢价', formatter: _ => {
                                                if (_ == 0) {
                                                    if (_item.draft_premium > 0) {
                                                        return format.badge("¥" + _item.draft_premium, "a-badge-primary");
                                                    }
                                                    return '-';
                                                }
                                                return format.badge("¥" + _, "a-badge-primary");
                                            }
                                        },
                                    ]);

                                    for (const whereKey in where) {
                                        table.setWhere(whereKey, where[whereKey]);
                                    }

                                    table.setSearch([
                                        {
                                            title: "搜索剧透内容",
                                            name: "search-draft",
                                            type: "input",
                                            width: 300
                                        }
                                    ]);

                                    table.enableSingleSelect();
                                    table.render();
                                }
                            },
                        ]
                    },
                ],
                assign: {},
                autoPosition: true,
                confirmText: `<i class="fa-duotone fa-regular fa-badge-check"></i> 确认选号`,
                width: "620px"
            });
        });
    }

    function _ShareItem() {
        $(`.shared-button`).click(() => {
            util.copyTextToClipboard(_item.share_url, () => {
                layer.msg("分享链接复制成功，快去分享给朋友吧！")
            });
        });
    }

    _SnapUp();//抢购
    _SwitchRace();
    _SwitchSku();
    _ChangeNum();
    _SetWholesaleMsg();
    _Coupon();//优惠券
    //自动询价
    _Abacus();
    //自动更新库存
    _GetStock();
    //支付方式
    _SetPayList();
    _RegisterCaptchaRefresh();
    _OptionalCard();

    _ShareItem();
}();
