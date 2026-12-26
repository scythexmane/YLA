/* YLA PROJECT — smooth scroll (Lenis) + stacked landing panels.
   How-it-works rolls over Programs, Tools is revealed behind it, Demo rolls
   over Tools, and the footer is revealed under the last CTA band.
   Works without Lenis too (native scroll); Lenis is optional vendor/lenis.min.js. */
(function () {
  'use strict';
  var landing = document.getElementById('landing');
  var dlg = document.getElementById('dlg');
  if (!landing) return;

  var root = document.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var lenis = null, els = null, ro = null, seen = new WeakSet();
  var layoutQueued = false, ticking = false, lastRoute = null;

  /* ---------- Lenis ---------- */
  function initLenis() {
    if (lenis || !window.Lenis || reduce.matches || window.YLA_TIER !== 'full') return;
    lenis = new window.Lenis({
      lerp: 0.085,                 /* weight of the glide */
      wheelMultiplier: 0.9,
      smoothWheel: true,
      syncTouch: false,            /* phones keep their native momentum */
      prevent: function (node) { return !!(node.closest && node.closest('dialog, textarea, .log')); }
    });
    lenis.on('scroll', update);    /* same frame as the scroll: no lag between layers */
    var mine = lenis;
    (function loop(t) { if (lenis !== mine) return; mine.raf(t); requestAnimationFrame(loop); })(0);
  }
  function syncLenis() {
    /* Lenis lives only on the landing: a stopped instance would still block the cabinet's scroll */
    if (landing.hidden) { if (lenis) { lenis.destroy(); lenis = null; } return; }
    initLenis();
    if (!lenis) return;
    if (dlg && dlg.open) lenis.stop(); else lenis.start();
  }

  window.ylaScrollTo = function (y) {
    if (lenis) lenis.scrollTo(y, { duration: 1.2 });
    else window.scrollTo({ top: y, behavior: reduce.matches ? 'auto' : 'smooth' });
  };

  /* ---------- layout: only on size changes, never per frame ---------- */
  function $(sel) { return landing.querySelector(sel); }
  function put(el, prop, val) { if (el.style[prop] !== val) el.style[prop] = val; }
  function watch(el) {
    if (!ro || seen.has(el)) return;       /* observe once: observe() always fires */
    seen.add(el);
    ro.observe(el);
  }
  function onSize(entries) {
    var changed = false;
    entries.forEach(function (en) {
      var h = en.target.offsetHeight;
      if (en.target.__h !== h) { en.target.__h = h; changed = true; }
    });
    if (changed) queue();
  }

  function layout() {
    layoutQueued = false;
    els = null;
    if (landing.hidden) return;
    var e = { a: $('.stackA'), b: $('.stackB'), programs: $('.secPrograms'), how: $('.warmZone'),
              tools: $('.toolsPanel'), demo: $('#demo'), last: $('.bandWash'), footer: $('footer') };
    if (!e.a || !e.b || !e.programs || !e.how || !e.tools || !e.demo) return;
    els = e;
    var vh = window.innerHeight;

    /* Programs scrolls normally, then pins by its bottom edge while How rolls over it */
    put(e.programs, 'top', Math.min(0, vh - e.programs.offsetHeight) + 'px');

    /* Tools is pulled up behind How, stays pinned long enough to be seen, then Demo covers it */
    var t = e.tools.offsetHeight;
    put(e.b, 'marginTop', -t + 'px');
    put(e.tools, 'top', Math.min(0, vh - t) + 'px');
    watch(e.programs); watch(e.tools);

    if (e.footer && e.last) {
      var fh = e.footer.offsetHeight;
      var pin = fh > 0 && fh <= vh;            /* too tall to pin: plain flow */
      e.footer.classList.toggle('stackFooter', pin);
      put(e.last, 'marginBottom', pin ? fh + 'px' : '');
      if (!pin && e.footer.classList.contains('parked')) { e.footer.classList.remove('parked'); wake(); }
    }
    update();
  }
  function queue() { if (!layoutQueued) { layoutQueued = true; requestAnimationFrame(layout); } }

  /* ---------- per scroll frame ---------- */
  function wake() {
    if (!window.YLA_STAGE) return;
    window.YLA_STAGE.wake();
    requestAnimationFrame(function () { window.YLA_STAGE.wake(); });
  }
  function cover(el, value) {
    var v = value.toFixed(2);
    if (el.__c !== v) { el.__c = v; el.style.setProperty('--cover', v); }
  }
  function ratio(top, vh) { return reduce.matches ? 0 : Math.min(1, Math.max(0, 1 - top / vh)); }
  function update() {
    ticking = false;
    var e = els;
    if (!e) return;
    var vh = window.innerHeight;
    /* read everything first, then write */
    var howTop = e.how.getBoundingClientRect().top;
    var demoTop = e.demo.getBoundingClientRect().top;
    var aBottom = e.a.getBoundingClientRect().bottom;
    var lastBottom = e.last ? e.last.getBoundingClientRect().bottom : Infinity;

    cover(e.programs, ratio(howTop, vh));
    cover(e.tools, ratio(demoTop, vh));
    e.tools.classList.toggle('idle', !(aBottom < vh && demoTop > 0));

    if (e.footer && e.footer.classList.contains('stackFooter')) {
      var exposed = lastBottom < vh + 160;
      if (exposed === e.footer.classList.contains('parked')) {   /* idle footer WebGL while covered */
        e.footer.classList.toggle('parked', !exposed);
        if (exposed) wake();
      }
    }
  }
  function onScroll() { if (!lenis && !ticking) { ticking = true; requestAnimationFrame(update); } }

  /* dropped to lite at runtime: hand scrolling back to the browser */
  window.addEventListener('yla:lite', function () { if (lenis) { lenis.destroy(); lenis = null; } });

  /* ---------- wiring ---------- */
  if ('ResizeObserver' in window) ro = new ResizeObserver(onSize);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', queue);
  window.addEventListener('load', queue);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queue);

  window.addEventListener('yla:render', function (ev) {
    var r = ev.detail && ev.detail.route;
    syncLenis();
    if (lenis && r !== lastRoute) lenis.scrollTo(0, { immediate: true, force: true });
    lastRoute = r;
    els = null;                              /* the landing markup was replaced */
    syncLenis();
    queue();
  });
  new MutationObserver(syncLenis).observe(landing, { attributes: true, attributeFilter: ['hidden'] });
  if (dlg) new MutationObserver(syncLenis).observe(dlg, { attributes: true, attributeFilter: ['open'] });
  if (reduce.addEventListener) reduce.addEventListener('change', function () { location.reload(); });

  syncLenis();
  queue();
})();
