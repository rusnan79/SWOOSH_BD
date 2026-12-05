/* =====================================================================
   SWOOSH SALE  —  shob discount-er hishab + upor-er moving banner, ek jaygay.
   index.html, shop.html, admin.html, shobai ei file use kore.

   Rule bodlate chao?  ->  admin.html-e "Sale offer" button (rekomended).
   Admin panel kaj na korle (rules update hoyni) niche DEFAULT_CONFIG bodlao.
   ===================================================================== */
(function () {
  'use strict';

  var CACHE_KEY = 'swoosh_sale_v1';
  var PROJECT_ID = 'swoosh-database';
  var API_KEY = 'AIzaSyDWBiKKfOQHAhYW5DGVeC3e58IaI3Ltm9E';   // public web key (already shop.html-e ache)

  var LABELS = {
    sneakers: 'Sneakers', slides: 'Slides', formal_shirts_pants: 'Formal Shirts & Pants',
    joggers_trousers: 'Joggers & Trousers', dropshoulder_tshirts: 'Dropshoulder T-Shirts',
    jackets_hoodies: 'Jackets & Hoodies', watches: 'Watches', heels_sandals: 'Heels & Sandals',
    tops: 'Tops', gowns: 'Gowns', hoodies_sweaters: 'Hoodies & Sweaters', shawl: 'Shawls',
    jewellery: 'Jewellery', bags: 'Bags & Accessories', sunglasses: 'Sunglasses',
    fragrance: 'Fragrance', umbrellas: 'Umbrellas'
  };

  /* Admin-e kono sale save kora na thakle ei offer-i cholbe.
     Men + Women shob sneakers 30%, Jackets/Hoodies/Sweaters/Shawl 20%. */
  var DEFAULT_CONFIG = {
    active: true,
    title: 'Winter Sale',
    bannerText: '',            // khali = auto banner. Ek line = ek message (max 6 line)
    bannerOn: null,            // null = sale live thakle dekhabe; true/false = admin-er pochonder (admin theke bodlay)
    bannerSpeed: 60,           // px / second (20 = dhire, 160 = druto)
    bannerDir: 'left',         // 'left' ba 'right'
    bannerBg: '',              // '' = site-er default (kalo). Admin theke color bodlano jay
    bannerFg: '',
    bannerHl: '',
    allActive: false,          // true hole SHOB product-e allPercent % discount
    allPercent: 0,
    // category-wise % (shob-product discount-er cheye egulo agey pay). 0 = ei category-te discount nai
    discounts: { sneakers: 30, jackets_hoodies: 20, hoodies_sweaters: 20, shawl: 20 }
  };

  /* ---------------- config ---------------- */
  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function clampPct(v) {
    var n = Math.round(Number(v));
    if (!isFinite(n) || n < 1) return 0;
    return n > 90 ? 90 : n;
  }

  var COLORS = { bg: '#0A0A0A', fg: '#FFFFFF', hl: '#FFD166' };   // banner-er default rong

  function hex(v) {
    v = String(v == null ? '' : v).trim();
    return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : '';
  }

  function normalize(raw) {
    var src = raw && typeof raw === 'object' ? raw : DEFAULT_CONFIG;
    var spd = Math.round(Number(src.bannerSpeed));
    if (!isFinite(spd) || spd <= 0) spd = 60;
    spd = Math.min(160, Math.max(20, spd));
    var srcD = src.discounts && typeof src.discounts === 'object' ? src.discounts : {};
    var d = {};
    Object.keys(srcD).forEach(function (k) {
      var v = srcD[k];
      if (v === null || v === undefined || v === '' || typeof v === 'boolean') return;
      if (Number(v) === 0) { d[k] = 0; return; }      // 0 = "ei category-te discount hobe na"
      var p = clampPct(v);
      if (p) d[k] = p;
    });
    return {
      active: src.active !== false,
      title: String(src.title == null ? '' : src.title).trim().slice(0, 40),
      bannerText: String(src.bannerText == null ? '' : src.bannerText).replace(/\r/g, '').trim().slice(0, 600),
      bannerOn: src.bannerOn === true ? true : (src.bannerOn === false ? false : null),
      bannerSpeed: spd,
      bannerDir: src.bannerDir === 'right' ? 'right' : 'left',
      bannerBg: hex(src.bannerBg),
      bannerFg: hex(src.bannerFg),
      bannerHl: hex(src.bannerHl),
      allActive: src.allActive === true,
      allPercent: clampPct(src.allPercent),
      discounts: d
    };
  }

  /* shob-product discount ON thakle tar %, noile 0 */
  function allPct(cfg) { return cfg.allActive ? cfg.allPercent : 0; }

  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  var current = normalize(readCache());
  var listeners = [];

  function isLive(cfg) {
    cfg = cfg || current;
    if (!cfg.active) return false;
    if (allPct(cfg) > 0) return true;
    return Object.keys(cfg.discounts).some(function (k) { return cfg.discounts[k] > 0; });
  }

  /* admin-er likha message: ek line = ek message (max 6) */
  function customLines(cfg) {
    return String(cfg.bannerText || '').split('\n').map(function (s) { return s.trim(); })
      .filter(Boolean).slice(0, 6).map(function (s) { return s.slice(0, 140); });
  }

  /* banner dekhabe ki? false = original static bar thakbe.
     bannerOn===false -> kokhono na;  bannerOn===true + admin-er nijer text -> sale off thakleo dekhabe;
     noile (auto) -> shudhu sale live thakle */
  function bannerShown(cfg) {
    cfg = cfg || current;
    if (cfg.bannerOn === false) return false;
    if (cfg.bannerOn === true && customLines(cfg).length) return true;
    return isLive(cfg);
  }

  function bannerLines(cfg) {
    cfg = cfg || current;
    var c = customLines(cfg);
    return c.length ? c : [autoBanner(cfg)];
  }

  function buildBanner(cfg) {
    cfg = cfg || current;
    var c = customLines(cfg);
    return c.length ? c.join('  ·  ') : autoBanner(cfg);
  }

  function autoBanner(cfg) {
    var order = Object.keys(LABELS);
    function idx(t) { var i = order.indexOf(t); return i < 0 ? 999 : i; }
    function label(t) { return LABELS[t] || t; }
    var all = allPct(cfg);
    var groups = {};
    var excluded = [];
    Object.keys(cfg.discounts).sort(function (a, b) { return idx(a) - idx(b); }).forEach(function (t) {
      var p = cfg.discounts[t];
      if (p === 0) { excluded.push(label(t)); return; }
      if (p === all) return;                     // shob-product-er motoi, alada likhar dorkar nai
      (groups[p] = groups[p] || []).push(label(t));
    });
    var parts = Object.keys(groups).map(Number).sort(function (a, b) { return b - a; }).map(function (p) {
      return 'Flat ' + p + '% OFF on ' + groups[p].join(', ');
    });
    if (all > 0) {
      var what = parts.length ? 'all other products' : 'all products';
      parts.push('Flat ' + all + '% OFF on ' + what + (excluded.length ? ' (except ' + excluded.join(', ') + ')' : ''));
    }
    var out = parts.join('  ·  ');
    if (cfg.title) out = cfg.title + '  ·  ' + out;
    return out.toUpperCase();
  }

  /* ---------------- price maths ---------------- */
  function parse(str) {
    var m = String(str == null ? '' : str).replace(/,/g, '').match(/[\d.]+/);
    return m ? parseFloat(m[0]) : null;
  }

  /* original price-er lekhar style (jemon "৳ 14,500") ThikThak rekhe shudhu songkhya-ta bodle dey */
  function format(orig, num) {
    var s = String(orig == null ? '' : orig);
    var n = Number(num).toLocaleString('en-US');
    return /\d/.test(s) ? s.replace(/\d[\d,]*(\.\d+)?/, n) : '৳ ' + n;
  }

  function percentFor(p) {
    if (!p || !isLive()) return 0;
    if (p.type && hasOwn(current.discounts, p.type)) return current.discounts[p.type];   // category rate agey (0 = discount nai)
    return allPct(current);                                                               // noile shob-product rate
  }

  function priceInfo(p) {
    var orig = p && p.price != null ? String(p.price) : '';
    var n = parse(orig);
    var pct = percentFor(p);
    if (!pct || n === null || n <= 0) {
      return { pct: 0, now: orig, was: null, nowNum: n, wasNum: n };
    }
    var nowNum = Math.round(n * (100 - pct) / 100);
    return { pct: pct, now: format(orig, nowNum), was: orig, nowNum: nowNum, wasNum: n };
  }

  /* ---------------- apply / subscribe ---------------- */
  function apply(raw) {
    var before = JSON.stringify(current);
    var next = normalize(raw);                 // raw == null  ->  DEFAULT_CONFIG
    current = next;
    try {
      if (raw) localStorage.setItem(CACHE_KEY, JSON.stringify(next));
      else localStorage.removeItem(CACHE_KEY);
    } catch (e) { /* ignore */ }
    var changed = JSON.stringify(next) !== before;
    if (changed) {
      renderTicker();
      listeners.slice().forEach(function (fn) { try { fn(current); } catch (e) { /* ignore */ } });
    }
    return changed;
  }

  function onChange(fn) { if (typeof fn === 'function') listeners.push(fn); }

  /* ---------------- Firestore (SDK chhara, halka REST) -- index.html-e use hoy ---------------- */
  function fieldVal(f) {
    if (!f) return undefined;
    if ('booleanValue' in f) return f.booleanValue;
    if ('stringValue' in f) return f.stringValue;
    if ('integerValue' in f) return Number(f.integerValue);
    if ('doubleValue' in f) return f.doubleValue;
    if ('mapValue' in f) {
      var o = {}, fs = (f.mapValue && f.mapValue.fields) || {};
      Object.keys(fs).forEach(function (k) { o[k] = fieldVal(fs[k]); });
      return o;
    }
    return undefined;
  }

  function fetchRemote() {
    if (typeof fetch !== 'function') return Promise.resolve();
    var url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID +
      '/databases/(default)/documents/products/_sale_settings?key=' + API_KEY;   // products collection-er rule-i kaj kore, notun rule lage na
    return fetch(url).then(function (r) {
      if (r.status === 404) { apply(null); return; }   // admin ekhono kichu save kore ni -> default offer
      if (!r.ok) return;                               // rules/network somossha -> cache ba default-i thakbe
      return r.json().then(function (j) {
        apply(fieldVal({ mapValue: { fields: j.fields || {} } }));
      });
    }).catch(function () { /* ignore */ });
  }

  /* ---------------- styles (ticker + sale price) ---------------- */
  var css = [
    '.tk-host.tk-on{padding:0;overflow:hidden;text-align:left;letter-spacing:normal;background:var(--tk-bg,#0A0A0A);color:var(--tk-fg,#fff)}',
    '.ticker{overflow:hidden;white-space:nowrap;padding:9px 0;line-height:1.25;contain:content}',
    '.ticker-track{display:flex;width:max-content;animation:swooshTicker 36s linear infinite;will-change:transform;backface-visibility:hidden;transform:translate3d(0,0,0)}',
    '@media (hover:hover){.ticker:hover .ticker-track{animation-play-state:paused}}',
    '.ticker-group{display:flex;flex:none}',
    '.ticker-item{display:inline-flex;align-items:center;flex:none;font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase}',
    '.ticker-item::after{content:"";flex:none;width:5px;height:5px;margin:0 26px;background:currentColor;opacity:.55;transform:rotate(45deg)}',
    '.tk-hl{color:var(--tk-hl,#FFD166);font-weight:700}',
    '@keyframes swooshTicker{from{transform:translate3d(0,0,0)}to{transform:translate3d(-50%,0,0)}}',
    '@media (max-width:600px){.ticker{padding:8px 0}.ticker-item{font-size:10px;letter-spacing:.1em}.ticker-item::after{margin:0 20px}}',
    '@media (prefers-reduced-motion:reduce){',
    '.ticker{white-space:normal;text-align:center;padding:9px 12px}',
    '.ticker-track{animation:none!important;width:auto;justify-content:center}',
    '.ticker-group{justify-content:center}.ticker-group+.ticker-group{display:none}',
    '.ticker-item:not(:first-child){display:none}.ticker-item::after{display:none}}',

    '.price-now{color:#C8102E;font-weight:700}',
    '.price-was{margin-left:7px;color:#8A8A8E;font-weight:400;font-size:.86em;text-decoration:line-through}',
    '.price-off{margin-left:7px;color:#C8102E;font-size:.78em;font-weight:700;letter-spacing:.04em}',
    '.tag-sale{position:absolute;left:10px;top:38px;z-index:3;background:#C8102E;color:#fff;font-size:10px;font-weight:700;letter-spacing:.08em;padding:5px 9px;text-transform:uppercase;line-height:1.2}',
    '.dt-chip.sale{background:#C8102E;border-color:#C8102E;color:#fff}',
    '.cart-was{margin-left:5px;text-decoration:line-through}',
    '.cart-now{color:#C8102E;font-weight:600}',
    '.cart-save{display:flex;justify-content:space-between;font-size:12.5px;font-weight:600;color:#1a7f3c;margin-bottom:8px}'
  ].join('\n');

  var styleEl = document.createElement('style');
  styleEl.id = 'swoosh-sale-css';
  styleEl.textContent = css;
  (document.head || document.documentElement).appendChild(styleEl);

  /* ---------------- moving banner ---------------- */
  var announceEl = null, staticHTML = '';
  var mounted = [];                       // je je jaygay banner ashe (website-er bar + admin preview)

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function itemHtml(text) {
    // inner <span> dorkar: flex item-er bhitore alada <b> thakle ager/porer space hariye jay
    return '<span class="ticker-item"><span>' +
      esc(text).replace(/(\d{1,2}%\s*OFF)/gi, '<b class="tk-hl">$1</b>') + '</span></span>';
  }

  function setVar(host, name, val) {
    if (val) host.style.setProperty(name, val); else host.style.removeProperty(name);
  }

  function layoutOne(rec) {
    var track = rec.host.querySelector('.ticker-track');
    if (!track) return;
    var groups = track.querySelectorAll('.ticker-group');
    if (groups.length < 2) return;
    var one = rec.lines.map(itemHtml).join('');
    groups[0].innerHTML = one;
    var w = groups[0].getBoundingClientRect().width || 320;
    var hostW = rec.host.clientWidth || window.innerWidth;
    var need = Math.max(1, Math.ceil((hostW * 1.25) / w));
    var html = '';
    for (var i = 0; i < need; i++) html += one;
    groups[0].innerHTML = html;
    groups[1].innerHTML = html;
    var gw = groups[0].getBoundingClientRect().width || (w * need);
    track.style.animationDuration = Math.max(6, gw / rec.speed) + 's';      // speed = px per second
    track.style.animationDirection = rec.dir === 'right' ? 'reverse' : 'normal';
    rec.w = hostW;
  }

  /* banner-ta kono element-e boshao (website-er upore-r bar, admin-er preview) */
  function mountTicker(host, cfg) {
    cfg = cfg || current;
    var lines = bannerLines(cfg);
    host.classList.add('tk-host', 'tk-on');
    setVar(host, '--tk-bg', cfg.bannerBg);
    setVar(host, '--tk-fg', cfg.bannerFg);
    setVar(host, '--tk-hl', cfg.bannerHl);
    host.innerHTML =
      '<div class="ticker" role="marquee" aria-label="' + esc(lines.join(' · ')) + '">' +
      '<div class="ticker-track"><div class="ticker-group"></div><div class="ticker-group" aria-hidden="true"></div></div></div>';
    mounted = mounted.filter(function (r) { return r.host !== host && r.host.isConnected; });
    var rec = { host: host, lines: lines, speed: cfg.bannerSpeed, dir: cfg.bannerDir, w: 0 };
    mounted.push(rec);
    layoutOne(rec);
  }

  function unmountTicker(host) {
    mounted = mounted.filter(function (r) { return r.host !== host; });
    host.classList.remove('tk-host', 'tk-on');
    ['--tk-bg', '--tk-fg', '--tk-hl'].forEach(function (n) { host.style.removeProperty(n); });
  }

  function relayoutAll() {
    mounted = mounted.filter(function (r) { return r.host.isConnected; });
    mounted.forEach(layoutOne);
  }

  function renderTicker() {
    if (!announceEl) return;
    if (bannerShown(current)) {
      announceEl.classList.add('is-sale');
      mountTicker(announceEl, current);
    } else {
      announceEl.classList.remove('is-sale');
      unmountTicker(announceEl);
      announceEl.innerHTML = staticHTML;
    }
  }

  function initTicker() {
    announceEl = document.querySelector('.announce');
    if (!announceEl) return;
    staticHTML = announceEl.innerHTML;
    renderTicker();
  }

  if (document.querySelector('.announce')) initTicker();
  else document.addEventListener('DOMContentLoaded', initTicker);

  var rt = null;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      mounted.forEach(function (r) { if ((r.host.clientWidth || window.innerWidth) !== r.w) layoutOne(r); });
    }, 200);
  }, { passive: true });
  window.addEventListener('load', relayoutAll);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayoutAll);

  /* ---------------- public API ---------------- */
  window.SwooshSale = {
    get: function () { return JSON.parse(JSON.stringify(current)); },
    apply: apply,
    onChange: onChange,
    isLive: isLive,
    percentFor: percentFor,
    priceInfo: priceInfo,
    parse: parse,
    format: format,
    buildBanner: buildBanner,
    bannerShown: bannerShown,
    mountTicker: mountTicker,
    unmountTicker: unmountTicker,
    COLORS: COLORS,
    fetchRemote: fetchRemote,
    labels: LABELS,
    DEFAULT: DEFAULT_CONFIG
  };
})();
