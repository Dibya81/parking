/* Nillu demo — shared behaviour. Plain JS, works from file:// with no build step. */
(function () {
  document.documentElement.classList.add('js');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Reveal on scroll
  function initReveal() {
    var els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('on'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('on'); io.unobserve(en.target); } });
    }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (e) { io.observe(e); });
  }

  // Number count-up: <span data-count="1280" data-prefix="₹" data-dec="0">
  function fmt(n, dec) { return n.toLocaleString('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
  function countUp(el) {
    var to = parseFloat(el.getAttribute('data-count')); var dec = parseInt(el.getAttribute('data-dec') || '0', 10);
    var pre = el.getAttribute('data-prefix') || ''; var suf = el.getAttribute('data-suffix') || '';
    if (reduce) { el.textContent = pre + fmt(to, dec) + suf; return; }
    var t0 = null, dur = 1400;
    function step(t) { if (!t0) t0 = t; var p = Math.min(1, (t - t0) / dur); var e = 1 - Math.pow(1 - p, 4);
      el.textContent = pre + fmt(to * e, dec) + suf; if (p < 1) requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }
  function initCounters() {
    var els = document.querySelectorAll('[data-count]');
    if (!('IntersectionObserver' in window)) { els.forEach(countUp); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { countUp(en.target); io.unobserve(en.target); } });
    }, { threshold: 0.4 });
    els.forEach(function (e) { io.observe(e); });
  }

  // Toast
  var toastEl;
  window.nToast = function (msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastEl._t); toastEl._t = setTimeout(function () { toastEl.classList.remove('on'); }, 2400);
  };

  // Demo navigation bar: lets a presenter jump between the 5 apps
  function initDemoBar() {
    if (document.body.hasAttribute('data-nodemo')) return;
    var app = document.body.getAttribute('data-app') || '';
    var links = [['website', 'Website', '../website/index.html'], ['driver', 'Driver', '../driver/index.html'], ['partner', 'Partner', '../partner/index.html'], ['attendant', 'Attendant', '../attendant/index.html'], ['admin', 'Admin', '../admin/index.html']];
    var bar = document.createElement('nav'); bar.className = 'demo-bar'; bar.setAttribute('aria-label', 'Demo apps');
    var h = '<a href="../index.html" title="All apps">nillu demo</a>';
    links.forEach(function (l) { h += '<a href="' + l[2] + '"' + (l[0] === app ? ' class="cur" aria-current="page"' : '') + '>' + l[1] + '</a>'; });
    bar.innerHTML = h; document.body.appendChild(bar);
  }

  // Simple tabs / segmented controls: [data-seg] > button[data-val]
  function initSegs() {
    document.querySelectorAll('[data-seg]').forEach(function (g) {
      g.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-val]'); if (!b) return;
        g.querySelectorAll('button[data-val]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        g.dispatchEvent(new CustomEvent('seg', { detail: b.getAttribute('data-val') }));
      });
    });
  }

  // Shared helpers
  window.nillu = {
    reduce: reduce,
    qs: function (s, r) { return (r || document).querySelector(s); },
    qsa: function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); },
    money: function (n) { return '₹' + Math.round(n).toLocaleString('en-IN'); },
    store: {
      get: function (k, d) { try { var v = localStorage.getItem('nillu.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
      set: function (k, v) { try { localStorage.setItem('nillu.' + k, JSON.stringify(v)); } catch (e) {} }
    },
    refreshReveal: initReveal, refreshCounters: initCounters
  };

  // Installable app: register the service worker when served over http(s)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    var depth = location.pathname.replace(/\/[^/]*$/, '/').split('/').filter(Boolean).length;
    var root = document.querySelector('link[rel=manifest]') ? '../' : (depth ? '../' : './');
    navigator.serviceWorker.register(root + 'sw.js', { scope: root }).catch(function () {});
  }
  document.addEventListener('DOMContentLoaded', function () { initReveal(); initCounters(); initDemoBar(); initSegs(); });
})();
