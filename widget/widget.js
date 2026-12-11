/*!
 * Compre o Conjunto — script da vitrine Nuvemshop
 * Mostra, na página do produto, as peças do conjunto com escolha de variação
 * e adiciona todas ao carrinho com um clique.
 */
(function () {
  'use strict';
  var API_BASE = '__API_BASE__';
  if (window.__compreOConjunto) return;
  window.__compreOConjunto = true;

  var LS = window.LS || {};

  // Áreas que NUNCA devem receber o bloco (busca, listagens, quick view, modais, carrinho lateral)
  var BLOCKED = '.js-item-product, .item-product, .js-quickshop-modal, .js-quickshop-container, ' +
    '.modal, [class*="modal"], [class*="quickshop"], [class*="search"], [class*="cart"], [class*="drawer"], [class*="suggest"]';
  function isProductPage() {
    if (/^\/(search|busca|categorias?|collections?|produtos?\/?$)/.test(location.pathname) || /[?&]q=/.test(location.search)) return false;
    if (LS.template && LS.template !== 'product') return false;
    if (document.body && /template-(category|search|home|cart|checkout)/.test(document.body.className)) return false;
    if (LS.product && LS.product.id) return true;
    return /\/(produtos|products)\/[^\/]+/.test(location.pathname);
  }
  function getProductId() {
    if (LS.product && LS.product.id) return LS.product.id;
    // fallback: só o formulário principal da página de produto (nunca cards de listagem)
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
  // Converte URL absoluta do produto em caminho do domínio atual (evita CORS com domínio próprio)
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
    var r = (s.radius != null ? s.radius : 8) + 'px';
    var css = '' +
      '.cdc{margin:24px 0;padding:16px;border:1px solid rgba(0,0,0,.12);border-radius:' + r + ';font-family:inherit;color:inherit;text-align:left}' +
      '.cdc h3{margin:0 0 12px;font-size:1.1em;font-weight:600;font-family:inherit}' +
      '.cdc-promo{display:inline-block;margin:-4px 0 10px;padding:3px 10px;border-radius:99px;font-size:.8em;font-weight:600;background:' + s.primary_color + ';color:' + s.text_color + '}' +
      '.cdc-item{display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid rgba(0,0,0,.08)}' +
      '.cdc-item:first-of-type{border-top:0}' +
      '.cdc-item.cdc-off{opacity:.5}' +
      '.cdc-item input[type=checkbox]{width:18px;height:18px;flex:none;margin:0;accent-color:' + s.primary_color + '}' +
      '.cdc-img{width:64px;height:64px;flex:none;object-fit:cover;border-radius:' + Math.min(parseInt(r, 10), 12) + 'px;background:#f2f2f2}' +
      '.cdc-info{flex:1;min-width:0}' +
      '.cdc-name{display:block;font-size:.95em;line-height:1.3;color:inherit;text-decoration:none;margin-bottom:4px}' +
      '.cdc-price{font-weight:600;font-size:.95em}' +
      '.cdc-price s{font-weight:400;opacity:.6;margin-right:6px;font-size:.9em}' +
      '.cdc select{margin-top:6px;width:100%;max-width:260px;padding:7px 10px;border:1px solid rgba(0,0,0,.25);border-radius:' + r + ';font:inherit;font-size:.9em;background:#fff;color:#222}' +
      '.cdc-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}' +
      '.cdc-chip{min-width:40px;padding:6px 10px;border:1px solid rgba(0,0,0,.3);border-radius:' + r + ';background:#fff;color:#222;font:inherit;font-size:.85em;line-height:1.2;cursor:pointer}' +
      '.cdc-chip[aria-pressed=true]{border-color:' + s.primary_color + ';box-shadow:inset 0 0 0 1px ' + s.primary_color + ';font-weight:600}' +
      '.cdc-chip[disabled]{opacity:.45;text-decoration:line-through;cursor:not-allowed}' +
      '.cdc-need select,.cdc-need .cdc-chip:not([disabled]){border-color:#d92d20}' +
      '.cdc-total{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:14px 0 10px;font-size:1em}' +
      '.cdc-total strong{font-size:1.15em}' +
      '.cdc-total s{opacity:.55;font-weight:400;font-size:.85em;margin-right:6px}' +
      '.cdc .cdc-btn{display:block;width:100%;padding:14px 16px;border:0;border-radius:' + r + ';cursor:pointer;font:inherit;font-weight:600;font-size:1em;' +
      'background:' + s.primary_color + ';color:' + s.text_color + '}' +
      '.cdc .cdc-btn[disabled]{opacity:.6;cursor:wait}' +
      '.cdc-msg{margin-top:8px;font-size:.9em;min-height:1em}' +
      '.cdc-msg.cdc-err{color:#d92d20}' +
      '.cdc-soldout{font-size:.85em;color:#d92d20}' +
      '.cdc-hint{margin:2px 0 0;font-size:.85em;opacity:.75}' +
      '.cdc-hint.cdc-ok{opacity:1;font-weight:600;color:' + s.primary_color + '}';
    var tag = document.createElement('style');
    tag.textContent = css;
    document.head.appendChild(tag);
  }

  // ---------- Variação escolhida na própria página ----------
  // Lê as opções marcadas no formulário do tema (ex.: Tamanho G) para pré-selecionar no bloco.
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

  // ---------- Renderização ----------
  function variantLabel(v) { return v.values.join(' / ') || 'Único'; }
  function hasChoice(p) { return p.variants.length > 1; }

  function renderSet(set, settings, currentId, form) {
    var box = document.createElement('div');
    box.className = 'cdc';
    box.setAttribute('data-cdc-set', set.id);
    var useButtons = settings.variant_style !== 'select';
    var disc = Number(set.discount_percent) || 0;
    var minItems = Math.max(2, Number(settings.min_items || set.min_items) || 2);
    var html = '<h3>' + esc(set.title) + '</h3>' +
      (disc ? '<span class="cdc-promo">−' + disc + '% levando ' + minItems + ' ou mais peças</span>' : '');
    set.products.forEach(function (p, i) {
      var available = p.variants.some(function (v) { return v.available; });
      var only = p.variants.length === 1 ? p.variants[0] : null;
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
        (p.image ? '<img class="cdc-img" src="' + esc(p.image) + '" alt="">' : '<span class="cdc-img"></span>') +
        '<div class="cdc-info">' +
        (String(p.id) === String(currentId)
          ? '<span class="cdc-name">' + esc(p.name) + '</span>'
          : '<a class="cdc-name" href="' + esc(samePath(p.url)) + '">' + esc(p.name) + '</a>') +
        '<div class="cdc-price"></div>' +
        (!available ? '<div class="cdc-soldout">Esgotado</div>' : '') +
        choices + '</div></div>';
      p._only = only;
    });
    html += '<div class="cdc-hint"></div><div class="cdc-total"><span>Total do conjunto</span><span><strong></strong></span></div>' +
      '<button type="button" class="cdc-btn">' + esc(settings.button_text) + '</button>' +
      '<div class="cdc-msg" role="status" aria-live="polite"></div>';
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
        if (active && on) {
          priceEl.innerHTML = '<s>' + money(v.price) + '</s>' + money(v.price * (1 - disc / 100));
        } else {
          priceEl.innerHTML = (v.compare_at_price ? '<s>' + money(v.compare_at_price) + '</s>' : '') + money(v.price);
        }
        el.classList.toggle('cdc-unchecked', !on);
        if (on) total += v.price;
      });
      var out = box.querySelector('.cdc-total strong');
      if (active && total) out.innerHTML = '<s>' + money(total) + '</s>' + money(total * (1 - disc / 100));
      else out.textContent = money(total);
      var hint = box.querySelector('.cdc-hint');
      if (disc) {
        hint.className = 'cdc-hint' + (active ? ' cdc-ok' : '');
        hint.textContent = active
          ? 'Desconto de ' + disc + '% aplicado no conjunto!'
          : 'Selecione ' + minItems + ' ou mais peças para ganhar ' + disc + '% de desconto.';
      } else hint.textContent = '';
    }

    // Pré-seleção: a peça desta página usa o tamanho já escolhido no tema;
    // as outras recebem o mesmo tamanho quando ele existir nelas.
    function syncFromPage() {
      var values = pageSelection(form);
      set.products.forEach(function (p, i) {
        if (!hasChoice(p)) return;
        var el = items[i];
        var isCurrent = String(p.id) === String(currentId);
        if (!isCurrent && chosenVariant(p, el)) return; // não sobrescreve escolha da cliente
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

    // Métrica: o bloco apareceu na tela
    var seen = false;
    function markSeen() { if (!seen) { seen = true; track(set.id, 'view'); } }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        if (entries.some(function (en) { return en.isIntersecting; })) { markSeen(); io.disconnect(); }
      }, { threshold: 0.4 });
      setTimeout(function () { io.observe(box); }, 0);
    } else markSeen();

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
        msg.textContent = msg.textContent || (useCoupon ? 'Conjunto adicionado! Aplicando seu desconto…' : 'Conjunto adicionado ao carrinho!');
        setTimeout(function () {
          var dest = settings.after_add === 'reload' ? location.pathname + location.search : (cartUrl || '/comprar/');
          // O link /discount/CUPOM aplica o cupom do conjunto automaticamente e segue para o destino
          if (useCoupon && ok >= minItems) location.href = '/discount/' + encodeURIComponent(set.coupon_code) + '?redirect_to=' + encodeURIComponent(dest);
          else if (settings.after_add === 'reload') location.reload();
          else location.href = dest;
        }, failed.length ? 2500 : 400);
      });
    });
    return box;
  }

  // ---------- Carrinho ----------
  // Usa o mesmo formulário de compra do tema: busca a página do produto, preenche as
  // variações e envia para /comprar/. Assim funciona em qualquer tema da Nuvemshop.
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
          if (el.tagName === 'SELECT' && /^variation/.test(el.name)) return; // tratado abaixo
          if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) return;
          if (el.type === 'submit' || el.type === 'button' || el.type === 'file') return;
          params.set(el.name, el.value);
        });
        // Preenche cada variação (Cor, Tamanho…) pelo nome da opção
        Array.prototype.forEach.call(selects, function (sel, idx) {
          var options = Array.prototype.slice.call(sel.options);
          var match = null;
          for (var i = 0; i < variant.values.length && !match; i++) {
            if (used[i]) continue;
            var want = norm(variant.values[i]);
            match = options.filter(function (o) { return norm(o.textContent) === want; })[0];
            if (match) used[i] = true;
          }
          if (!match && variant.values[idx] != null) { // tenta pela posição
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
  // Procura o formulário do PRODUTO (o carrinho lateral também tem um form para /comprar/)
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
    if (!isProductPage()) return;
    var productId = getProductId();
    var storeId = getStoreId();
    if (!productId || !storeId) return;
    var form = productForm();
    var mp = mountPoint(form);
    if (!mp || (mp.el.closest && mp.el.closest(BLOCKED) && mp.el.id !== 'compre-o-conjunto')) return;
    if (document.querySelector('.cdc[data-cdc-set]')) return;

    fetch(API_BASE + '/api/public/sets?store=' + encodeURIComponent(storeId) + '&product=' + encodeURIComponent(productId))
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.sets || !data.sets.length) return;
        var s = data.settings;
        if (s.show_on_mobile === false && window.matchMedia('(max-width: 767px)').matches) return;
        injectCss(s);
        var frag = document.createDocumentFragment();
        data.sets.forEach(function (set) { frag.appendChild(renderSet(set, s, productId, form)); });
        if (mp.mode === 'inside') mp.el.appendChild(frag);
        else mp.el.parentNode.insertBefore(frag, mp.el.nextSibling);
      })
      .catch(function (e) { console.warn('[Compre o Conjunto]', e); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
