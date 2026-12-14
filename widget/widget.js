/*!
 * Compre o Conjunto — script da vitrine Nuvemshop (v5)
 * Mostra, na página do produto, os kits de que ele faz parte. Quando o produto
 * está em mais de um kit, cada kit aparece separado em abas, para a cliente escolher.
 */
(function () {
  'use strict';
  var API_BASE = '__API_BASE__';
  if (window.__compreOConjunto) return;
  window.__compreOConjunto = true;

  var LS = window.LS || {};

  // Áreas que NUNCA recebem o bloco (busca, listagens, quick view, modais, carrinho lateral)
  var BLOCKED = '.js-item-product, .item-product, .js-quickshop-modal, .js-quickshop-container, ' +
    '.modal, [class*="modal"], [class*="quickshop"], [class*="search"], [class*="cart"], [class*="drawer"], [class*="suggest"], ' +
    '[data-store^="product-item"], [data-store="search-page"], .js-search-container, .js-search-suggest';

  // Só roda na página de UM produto. Busca, categorias, home e carrinho ficam de fora.
  function isProductPage() {
    var path = location.pathname.toLowerCase();
    if (/^\/(search|busca|pesquisa|categorias?|categories|collections?|colecoes|comprar|checkout|account|conta)(\/|$)/.test(path)) return false;
    if (/[?&](q|search|s)=/.test(location.search)) return false;
    if (LS.template && LS.template !== 'product') return false;
    var bodyCls = (document.body && document.body.className) || '';
    if (/template-(category|search|home|cart|checkout|page)/.test(bodyCls)) return false;
    if (/template-product/.test(bodyCls)) return true;
    if (LS.product && LS.product.id) return true;
    return /^\/(produtos|products)\/[^\/]+\/?$/.test(path);
  }
  function getProductId() {
    if (LS.product && LS.product.id) return LS.product.id;
    var inputs = document.querySelectorAll('#product_form input[name="add_to_cart"], form.js-product-form input[name="add_to_cart"]');
    for (var i = 0; i < inputs.length; i++) if (!inputs[i].closest(BLOCKED)) return inputs[i].value;
    return null;
  }
  function getStoreId() { return LS.store && LS.store.id; }

  var currency = (LS.currency && LS.currency.code) || 'BRL';
  function money(v) {
    try { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: currency }).format(v); }
    catch (e) { return 'R$ ' + Number(v).toFixed(2).replace('.', ','); }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) { return String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function samePath(url) {
    try { var u = new URL(url, location.origin); return u.pathname + u.search; } catch (e) { return url; }
  }
  function track(setId, type, items, value) {
    try {
      var body = JSON.stringify({ store: getStoreId(), set: setId, type: type, items: items || 0, value: value || 0 });
      var url = API_BASE + '/api/public/track';
      if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' }))) return;
      fetch(url, { method: 'POST', body: body, keepalive: true, mode: 'cors' }).catch(function () {});
    } catch (e) { /* métricas nunca podem quebrar a loja */ }
  }

  // ---------- Estilos ----------
  function injectCss(s) {
    var R = (s.radius != null ? s.radius : 8);
    var r = R + 'px', ri = Math.min(R, 12) + 'px';
    var P = s.primary_color || '#111', T = s.text_color || '#fff';
    var BG = s.bg_color || '#fff', BD = s.border_color || 'rgba(0,0,0,.12)';
    var IMG = [56, 72, 88].indexOf(Number(s.image_size)) >= 0 ? Number(s.image_size) : 72;
    // Fonte dos títulos: a mesma do H1 da página do produto (ex.: "Zalando Sans Expanded" na Talk)
    var HF = 'inherit';
    if (s.heading_font !== 'inherit') {
      var h1 = document.querySelector('h1');
      if (h1) HF = getComputedStyle(h1).fontFamily || 'inherit';
    }
    var css = '' +
      '.cdc-wrap{margin:24px 0;font-family:inherit;color:inherit;text-align:left;max-width:100%;min-width:0}' +
      '.cdc-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:0 0 10px}' +
      '.cdc-head h3{margin:0;font-size:1.15em;font-weight:700;font-family:' + HF + ';letter-spacing:-.01em;line-height:1.2}' +
      '.cdc-head small{opacity:.65;font-size:.85em}' +
      // abas de kits
      '.cdc-tabs{display:flex;gap:8px;overflow-x:auto;width:0;min-width:100%;padding:2px 2px 10px;margin:0 0 4px;scrollbar-width:thin;-webkit-overflow-scrolling:touch;padding-top:10px}' +
      '.cdc-tab{flex:0 0 auto;display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:132px;max-width:220px;padding:10px 12px;' +
        'border:1px solid ' + BD + ';border-radius:' + r + ';background:' + BG + ';color:inherit;font:inherit;text-align:left;cursor:pointer;position:relative}' +
      '.cdc-tab b{font-size:.9em;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}' +
      '.cdc-tab span{font-size:.78em;opacity:.7}' +
      '.cdc-tab i{font-style:normal;position:absolute;top:-8px;right:8px;padding:1px 7px;border-radius:99px;font-size:.72em;font-weight:700;background:' + P + ';color:' + T + '}' +
      '.cdc-tab[aria-selected=true]{border-color:' + P + ';box-shadow:inset 0 0 0 1px ' + P + '}' +
      '.cdc-tab:focus-visible{outline:2px solid ' + P + ';outline-offset:2px}' +
      // cartão do kit
      '.cdc{padding:16px;border:1px solid ' + BD + ';border-radius:' + r + ';background:' + BG + '}' +
      '.cdc[hidden]{display:none}' +
      '.cdc-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px;margin:0 0 6px}' +
      '.cdc-top h4{margin:0;font-size:1em;font-weight:700;font-family:' + HF + '}' +
      '.cdc-promo{display:inline-block;padding:3px 10px;border-radius:99px;font-size:.78em;font-weight:700;background:' + P + ';color:' + T + '}' +
      '.cdc-item{display:flex;gap:12px;align-items:center;padding:12px 0;border-top:1px solid rgba(0,0,0,.08);transition:opacity .15s}' +
      '.cdc-item:first-of-type{border-top:0}' +
      '.cdc-item.cdc-off,.cdc-item.cdc-unchecked{opacity:.5}' +
      '.cdc-item input[type=checkbox]{width:20px;height:20px;flex:none;margin:0;accent-color:' + P + ';cursor:pointer}' +
      '.cdc-img{width:' + IMG + 'px;height:' + IMG + 'px;flex:none;object-fit:cover;border-radius:' + ri + ';background:#f2f2f2}' +
      '.cdc-info{flex:1;min-width:0}' +
      '.cdc-name{display:block;font-size:.95em;line-height:1.3;color:inherit;text-decoration:none;margin-bottom:3px}' +
      'a.cdc-name:hover{text-decoration:underline}' +
      '.cdc-here{display:inline-block;margin-left:6px;padding:0 6px;border-radius:4px;font-size:.72em;font-weight:600;background:rgba(0,0,0,.07);vertical-align:1px}' +
      '.cdc-price{font-weight:700;font-size:.95em}' +
      '.cdc-price s{font-weight:400;opacity:.55;margin-right:6px;font-size:.88em}' +
      '.cdc select{margin-top:6px;width:100%;max-width:260px;padding:7px 10px;border:1px solid rgba(0,0,0,.25);border-radius:' + r + ';font:inherit;font-size:.9em;background:#fff;color:#222}' +
      '.cdc-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}' +
      '.cdc-chip{min-width:40px;padding:6px 10px;border:1px solid rgba(0,0,0,.3);border-radius:' + r + ';background:#fff;color:#222;font:inherit;font-size:.85em;line-height:1.2;cursor:pointer}' +
      '.cdc-chip[aria-pressed=true]{border-color:' + P + ';box-shadow:inset 0 0 0 1px ' + P + ';font-weight:700}' +
      '.cdc-chip[disabled]{opacity:.4;text-decoration:line-through;cursor:not-allowed}' +
      '.cdc-need select,.cdc-need .cdc-chip:not([disabled]){border-color:#d92d20}' +
      '.cdc-foot{margin-top:6px;padding-top:12px;border-top:1px dashed rgba(0,0,0,.15)}' +
      '.cdc-hint{margin:0 0 8px;font-size:.85em;opacity:.8}' +
      '.cdc-hint.cdc-ok{opacity:1;font-weight:700;color:' + P + '}' +
      '.cdc-total{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:0 0 2px;font-size:1em}' +
      '.cdc-total strong{font-size:1.25em}' +
      '.cdc-total s{opacity:.5;font-weight:400;font-size:.8em;margin-right:6px}' +
      '.cdc-save{min-height:1.1em;margin:0 0 10px;font-size:.85em;font-weight:600;color:#067647;text-align:right}' +
      '.cdc .cdc-btn{display:block;width:100%;padding:15px 16px;border:0;border-radius:' + r + ';cursor:pointer;font:inherit;font-weight:700;font-size:1em;letter-spacing:' + (s.button_uppercase ? '.08em' : '.02em') + ';text-transform:' + (s.button_uppercase ? 'uppercase' : 'none') + ';' +
        'background:' + P + ';color:' + T + '}' +
      '.cdc .cdc-btn:hover{filter:brightness(1.08)}' +
      '.cdc .cdc-btn[disabled]{opacity:.6;cursor:wait}' +
      '.cdc-msg{margin-top:8px;font-size:.9em;min-height:1em}' +
      '.cdc-msg.cdc-err{color:#d92d20}' +
      '.cdc-soldout{font-size:.85em;color:#d92d20}' +
      '@media (max-width:480px){.cdc{padding:12px}.cdc-img{width:' + Math.min(IMG, 60) + 'px;height:' + Math.min(IMG, 60) + 'px}.cdc-tab{min-width:120px}.cdc-chip{max-width:100%;white-space:normal}}';
    var tag = document.createElement('style');
    tag.setAttribute('data-cdc', '');
    tag.textContent = css;
    document.head.appendChild(tag);
  }

  // ---------- Variação escolhida na própria página ----------
  function pageSelection(form) {
    if (!form) return [];
    return Array.prototype.map.call(form.querySelectorAll('select[name^="variation"]'), function (sel) {
      var o = sel.options[sel.selectedIndex];
      return o ? norm(o.textContent) : '';
    }).filter(Boolean);
  }
  function findVariant(p, values) {
    if (!values.length) return null;
    return p.variants.filter(function (v) {
      return v.available && v.values.length === values.length &&
        v.values.every(function (x) { return values.indexOf(norm(x)) >= 0; });
    })[0] || null;
  }

  // ---------- Um kit ----------
  function variantLabel(v) { return v.values.join(' / ') || 'Único'; }
  function hasChoice(p) { return p.variants.length > 1; }
  function minItemsOf(set, settings) { return Math.max(2, Number(set.min_items || settings.min_items) || 2); }
  function txt(v, d) { v = v == null ? '' : String(v).trim(); return v || d; }

  function renderSet(set, settings, currentId, form, multi) {
    var box = document.createElement('div');
    box.className = 'cdc';
    box.setAttribute('data-cdc-set', set.id);
    box.setAttribute('role', multi ? 'tabpanel' : 'region');
    box.id = 'cdc-panel-' + set.id;
    var useButtons = settings.variant_style !== 'select';
    var disc = Number(set.discount_percent) || 0;
    var minItems = minItemsOf(set, settings);
    var html = '<div class="cdc-top"><h4>' + esc(set.title) + '</h4>' +
      (disc ? '<span class="cdc-promo">−' + disc + '% levando ' + minItems + '+ peças</span>' : '') + '</div>';
    set.products.forEach(function (p, i) {
      var available = p.variants.some(function (v) { return v.available; });
      var only = p.variants.length === 1 ? p.variants[0] : null;
      var isHere = String(p.id) === String(currentId);
      var choices = '';
      if (available && hasChoice(p)) {
        choices = useButtons
          ? '<div class="cdc-chips" role="group" aria-label="Escolha a opção de ' + esc(p.name) + '">' +
            p.variants.map(function (v) {
              return '<button type="button" class="cdc-chip" data-v="' + v.id + '" aria-pressed="false"' + (v.available ? '' : ' disabled') + '>' +
                esc(variantLabel(v)) + '</button>';
            }).join('') + '</div>'
          : '<select aria-label="Escolha a variação de ' + esc(p.name) + '"><option value="">Selecione ' +
            esc((p.attributes || []).join(' / ').toLowerCase() || 'a opção') + '</option>' +
            p.variants.map(function (v) {
              return '<option value="' + v.id + '"' + (v.available ? '' : ' disabled') + '>' +
                esc(variantLabel(v)) + (v.available ? '' : ' (esgotado)') + '</option>';
            }).join('') + '</select>';
      }
      html += '<div class="cdc-item' + (available ? '' : ' cdc-off') + '" data-i="' + i + '">' +
        '<input type="checkbox" ' + (available ? 'checked' : 'disabled') + ' aria-label="Incluir ' + esc(p.name) + '">' +
        (p.image ? '<img class="cdc-img" src="' + esc(p.image) + '" alt="" loading="eager">' : '<span class="cdc-img"></span>') +
        '<div class="cdc-info">' +
        (isHere
          ? '<span class="cdc-name">' + esc(p.name) + '<span class="cdc-here">esta peça</span></span>'
          : '<a class="cdc-name" href="' + esc(samePath(p.url)) + '">' + esc(p.name) + '</a>') +
        '<div class="cdc-price"></div>' +
        (!available ? '<div class="cdc-soldout">Esgotado</div>' : '') +
        choices + '</div></div>';
      p._only = only;
    });
    html += '<div class="cdc-foot"><div class="cdc-hint"></div>' +
      '<div class="cdc-total"><span>' + esc(txt(settings.total_label, 'Total do kit')) + '</span><span><strong></strong></span></div>' +
      '<div class="cdc-save"></div>' +
      '<button type="button" class="cdc-btn">' + esc(txt(settings.button_text, 'Comprar junto')) + '</button>' +
      '<div class="cdc-msg" role="status" aria-live="polite"></div></div>';
    box.innerHTML = html;

    var items = box.querySelectorAll('.cdc-item');

    function chosenVariant(p, el) {
      if (p._only) return p._only.available ? p._only : null;
      var id = null;
      var sel = el.querySelector('select');
      if (sel) id = sel.value;
      var chip = el.querySelector('.cdc-chip[aria-pressed=true]');
      if (chip) id = chip.getAttribute('data-v');
      return id ? p.variants.filter(function (v) { return String(v.id) === String(id); })[0] : null;
    }
    function choose(el, variantId) {
      var sel = el.querySelector('select');
      if (sel) sel.value = variantId ? String(variantId) : '';
      Array.prototype.forEach.call(el.querySelectorAll('.cdc-chip'), function (c) {
        c.setAttribute('aria-pressed', String(String(c.getAttribute('data-v')) === String(variantId)));
      });
      el.classList.remove('cdc-need');
    }
    function cheapest(p) {
      var av = p.variants.filter(function (v) { return v.available; });
      var list = (av.length ? av : p.variants);
      return list.reduce(function (m, v) { return v.price < m.price ? v : m; }, list[0]);
    }
    function checkedCount() {
      var n = 0;
      Array.prototype.forEach.call(items, function (el) { if (el.querySelector('input').checked) n++; });
      return n;
    }
    function discountActive() { return disc > 0 && checkedCount() >= minItems; }
    function update() {
      var total = 0, active = discountActive();
      set.products.forEach(function (p, i) {
        var el = items[i];
        var v = chosenVariant(p, el) || cheapest(p);
        var on = el.querySelector('input').checked;
        var priceEl = el.querySelector('.cdc-price');
        if (active && on) priceEl.innerHTML = '<s>' + money(v.price) + '</s>' + money(v.price * (1 - disc / 100));
        else priceEl.innerHTML = (v.compare_at_price ? '<s>' + money(v.compare_at_price) + '</s>' : '') + money(v.price);
        el.classList.toggle('cdc-unchecked', !on && !el.classList.contains('cdc-off'));
        if (on) total += v.price;
      });
      var out = box.querySelector('.cdc-total strong');
      var save = box.querySelector('.cdc-save');
      if (active && total) {
        out.innerHTML = '<s>' + money(total) + '</s>' + money(total * (1 - disc / 100));
        save.textContent = settings.show_savings === false ? '' : 'Você economiza ' + money(total * disc / 100);
      } else { out.textContent = money(total); save.textContent = ''; }
      var hint = box.querySelector('.cdc-hint');
      if (disc) {
        var falta = minItems - checkedCount();
        hint.className = 'cdc-hint' + (active ? ' cdc-ok' : '');
        hint.textContent = active
          ? '✓ Desconto de ' + disc + '% aplicado neste kit'
          : 'Marque mais ' + falta + ' peça' + (falta > 1 ? 's' : '') + ' para ganhar ' + disc + '% de desconto.';
      } else { hint.textContent = ''; }
    }

    // Pré-seleção: a peça desta página usa o tamanho escolhido no tema;
    // as outras recebem o mesmo tamanho quando ele existir nelas.
    function syncFromPage() {
      var values = pageSelection(form);
      set.products.forEach(function (p, i) {
        if (!hasChoice(p)) return;
        var el = items[i];
        var isCurrent = String(p.id) === String(currentId);
        if (!isCurrent && chosenVariant(p, el)) return;
        var v = findVariant(p, values);
        if (v) choose(el, v.id);
      });
      update();
    }

    box.addEventListener('click', function (e) {
      var chip = e.target.closest && e.target.closest('.cdc-chip');
      if (!chip || chip.disabled) return;
      var el = chip.closest('.cdc-item');
      choose(el, chip.getAttribute('aria-pressed') === 'true' ? null : chip.getAttribute('data-v'));
      update();
    });
    box.addEventListener('change', function (e) {
      if (e.target.tagName === 'SELECT') e.target.closest('.cdc-item').classList.remove('cdc-need');
      update();
    });
    if (form) {
      form.addEventListener('change', syncFromPage);
      form.addEventListener('click', function () { setTimeout(syncFromPage, 60); });
    }
    syncFromPage();

    // Métrica: o kit apareceu na tela (conta uma vez por kit)
    box._seen = false;
    box._markSeen = function () { if (!box._seen && !box.hidden) { box._seen = true; track(set.id, 'view'); } };

    var btn = box.querySelector('.cdc-btn');
    var msg = box.querySelector('.cdc-msg');
    btn.addEventListener('click', function () {
      msg.className = 'cdc-msg';
      msg.textContent = '';
      var picks = [], missing = false;
      set.products.forEach(function (p, i) {
        var el = items[i];
        if (!el.querySelector('input').checked) return;
        var v = chosenVariant(p, el);
        if (!v) { missing = true; el.classList.add('cdc-need'); return; }
        picks.push({ product: p, variant: v });
      });
      if (missing) { msg.className = 'cdc-msg cdc-err'; msg.textContent = 'Escolha a opção de cada peça marcada.'; return; }
      if (!picks.length) { msg.className = 'cdc-msg cdc-err'; msg.textContent = 'Marque pelo menos uma peça.'; return; }

      btn.disabled = true;
      var original = btn.textContent;
      btn.textContent = 'Adicionando…';
      var ok = 0, failed = [], cartUrl = null, value = 0;
      var useCoupon = disc > 0 && set.coupon_code && picks.length >= minItems;
      picks.reduce(function (chain, pick) {
        return chain.then(function () {
          return addToCart(pick.product, pick.variant).then(function (url) { ok++; value += pick.variant.price; cartUrl = cartUrl || url; })
            .catch(function (err) { console.warn('[Compre o Conjunto]', err); failed.push(pick.product.name); });
        });
      }, Promise.resolve()).then(function () {
        btn.disabled = false;
        btn.textContent = original;
        if (ok) track(set.id, 'add', ok, Math.round(value * 100) / 100);
        if (failed.length) {
          msg.className = 'cdc-msg cdc-err';
          msg.textContent = (ok ? ok + ' peça(s) adicionada(s). ' : '') + 'Não foi possível adicionar: ' + failed.join(', ') + '.';
          if (!ok) return;
        }
        msg.textContent = msg.textContent || (useCoupon ? 'Kit adicionado! Aplicando seu desconto…' : 'Kit adicionado ao carrinho!');
        setTimeout(function () {
          var dest = settings.after_add === 'reload' ? location.pathname + location.search : (cartUrl || '/comprar/');
          if (useCoupon && ok >= minItems) location.href = '/discount/' + encodeURIComponent(set.coupon_code) + '?redirect_to=' + encodeURIComponent(dest);
          else if (settings.after_add === 'reload') location.reload();
          else location.href = dest;
        }, failed.length ? 2500 : 400);
      });
    });
    return box;
  }

  // ---------- Vários kits: abas para separar ----------
  function renderKits(sets, settings, currentId, form) {
    var wrap = document.createElement('div');
    wrap.className = 'cdc-wrap';
    var multi = sets.length > 1;
    var head = '<div class="cdc-head"><h3>' + esc(txt(settings.heading_text, 'Compre junto')) + '</h3>' +
      (multi ? '<small>' + sets.length + ' kits com esta peça</small>' : '') + '</div>';
    wrap.innerHTML = head;
    if (!multi) {
      // um só kit: o cartão mostra o nome do kit (ou a quantidade de peças, se o nome repetir o título)
      var single = renderSet(sets[0], settings, currentId, form, false);
      var h4 = single.querySelector('.cdc-top h4');
      if (h4 && norm(sets[0].title) === norm(txt(settings.heading_text, 'Compre junto'))) h4.textContent = sets[0].products.length + ' peças';
      wrap.appendChild(single);
      wrap._panels = [single];
      return wrap;
    }
    var tabs = document.createElement('div');
    tabs.className = 'cdc-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Escolha o kit');
    tabs.innerHTML = sets.map(function (s, i) {
      var d = Number(s.discount_percent) || 0;
      return '<button type="button" class="cdc-tab" role="tab" id="cdc-tab-' + s.id + '" aria-controls="cdc-panel-' + s.id + '"' +
        ' aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '" data-k="' + i + '">' +
        (d ? '<i>−' + d + '%</i>' : '') + '<b>' + esc(s.title) + '</b><span>' + s.products.length + ' peças</span></button>';
    }).join('');
    wrap.appendChild(tabs);
    var panels = sets.map(function (s, i) {
      var p = renderSet(s, settings, currentId, form, true);
      p.setAttribute('aria-labelledby', 'cdc-tab-' + s.id);
      p.hidden = i !== 0;
      wrap.appendChild(p);
      return p;
    });
    function select(i, focus) {
      Array.prototype.forEach.call(tabs.children, function (t, k) {
        t.setAttribute('aria-selected', String(k === i));
        t.tabIndex = k === i ? 0 : -1;
      });
      panels.forEach(function (p, k) { p.hidden = k !== i; });
      if (focus) tabs.children[i].focus();
      if (wrap._visible) panels[i]._markSeen();
    }
    tabs.addEventListener('click', function (e) {
      var t = e.target.closest('.cdc-tab'); if (t) select(Number(t.getAttribute('data-k')));
    });
    tabs.addEventListener('keydown', function (e) {
      var cur = Number(document.activeElement && document.activeElement.getAttribute('data-k'));
      if (isNaN(cur)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); select((cur + 1) % panels.length, true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); select((cur - 1 + panels.length) % panels.length, true); }
    });
    wrap._panels = panels;
    return wrap;
  }

  // ---------- Carrinho ----------
  function addToCart(product, variant) {
    return fetch(samePath(product.url), { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('Página do produto indisponível'); return r.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var input = doc.querySelector('input[name="add_to_cart"][value="' + product.id + '"]');
        var form = input && input.closest('form');
        if (!form) throw new Error('Formulário de compra não encontrado para ' + product.name);

        var params = new URLSearchParams();
        var used = {};
        var selects = form.querySelectorAll('select[name^="variation"]');
        Array.prototype.forEach.call(form.elements, function (el) {
          if (!el.name || el.disabled) return;
          if (el.tagName === 'SELECT' && /^variation/.test(el.name)) return;
          if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) return;
          if (el.type === 'submit' || el.type === 'button' || el.type === 'file') return;
          params.set(el.name, el.value);
        });
        Array.prototype.forEach.call(selects, function (sel, idx) {
          var options = Array.prototype.slice.call(sel.options);
          var match = null;
          for (var i = 0; i < variant.values.length && !match; i++) {
            if (used[i]) continue;
            var want = norm(variant.values[i]);
            match = options.filter(function (o) { return norm(o.textContent) === want; })[0];
            if (match) used[i] = true;
          }
          if (!match && variant.values[idx] != null) {
            var w = norm(variant.values[idx]);
            match = options.filter(function (o) { return norm(o.textContent).indexOf(w) === 0; })[0];
          }
          if (!match) throw new Error('Variação "' + variant.values.join(' / ') + '" não encontrada em ' + product.name);
          params.set(sel.name, match.value);
        });
        params.set('add_to_cart', String(product.id));
        params.set('quantity', '1');
        params.set('variant_id', String(variant.id));

        var action = samePath(form.getAttribute('action') || '/comprar/');
        return fetch(action, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: params.toString(),
        }).then(function (r) {
          if (!r.ok) throw new Error('Carrinho respondeu ' + r.status);
          return action;
        });
      });
  }

  // ---------- Inicialização ----------
  function productForm() {
    var pid = getProductId();
    var candidates = [document.getElementById('product_form')]
      .concat([].slice.call(document.querySelectorAll('form.js-product-form')))
      .concat([].slice.call(document.querySelectorAll('form input[name="add_to_cart"][value="' + pid + '"]')).map(function (i) { return i.form; }));
    for (var i = 0; i < candidates.length; i++) {
      var f = candidates[i];
      if (f && f.offsetParent !== null && !f.closest(BLOCKED)) return f;
    }
    return null;
  }
  function mountPoint(form) {
    var custom = document.getElementById('compre-o-conjunto');
    if (custom) return { el: custom, mode: 'inside' };
    return form ? { el: form, mode: 'after' } : null;
  }

  function init() {
    try {
      if (!isProductPage()) return;
      var productId = getProductId();
      var storeId = getStoreId();
      if (!productId || !storeId) return;
      var form = productForm();
      var mp = mountPoint(form);
      if (!mp || (mp.el.id !== 'compre-o-conjunto' && mp.el.closest && mp.el.closest(BLOCKED))) return;
      if (document.querySelector('.cdc-wrap')) return;

      fetch(API_BASE + '/api/public/sets?store=' + encodeURIComponent(storeId) + '&product=' + encodeURIComponent(productId))
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (!data || !data.sets || !data.sets.length) return;
          if (!isProductPage() || document.querySelector('.cdc-wrap')) return; // a página pode ter mudado
          var s = data.settings || {};
          if (s.show_on_mobile === false && window.matchMedia('(max-width: 767px)').matches) return;
          // o mesmo kit não aparece duas vezes
          var seen = {};
          var sets = data.sets.filter(function (x) { if (seen[x.id]) return false; seen[x.id] = 1; return x.products && x.products.length; });
          if (!sets.length) return;
          if (!document.querySelector('style[data-cdc]')) injectCss(s);
          var wrap = renderKits(sets, s, productId, form);
          if (mp.mode === 'inside') mp.el.appendChild(wrap);
          else mp.el.parentNode.insertBefore(wrap, mp.el.nextSibling);
          var visibleKit = function () { return wrap._panels.filter(function (p) { return !p.hidden; })[0]; };
          if ('IntersectionObserver' in window) {
            var io = new IntersectionObserver(function (entries) {
              if (entries.some(function (en) { return en.isIntersecting; })) {
                wrap._visible = true; visibleKit()._markSeen(); io.disconnect();
              }
            }, { threshold: 0.3 });
            io.observe(wrap);
          } else { wrap._visible = true; visibleKit()._markSeen(); }
        })
        .catch(function (e) { console.warn('[Compre o Conjunto]', e); });
    } catch (e) { console.warn('[Compre o Conjunto]', e); /* nunca quebra a loja */ }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
