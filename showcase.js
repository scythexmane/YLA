/* YLA PROJECT — Programs halftone, macOS demo stage.
   app.js renders the markup; this file only animates it. Everything idles at zero cost. */
(function () {
  'use strict';
  var landing = document.getElementById('landing');
  if (!landing) return;
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var TAU = Math.PI * 2;

  /* ============ Programs: one dot grid that re-forms per direction ============ */
  var SHAPES = [
    function (c) { ring(c, 78, 100, 46); disc(c, 132, 100, 40); },                       /* mentorship */
    function (c) { poly(c, [[24, 168], [100, 58], [176, 168]]); disc(c, 100, 30, 16); }, /* leadership */
    function (c) { c.beginPath(); c.moveTo(100, 12);                                     /* startup    */
      c.quadraticCurveTo(112, 88, 188, 100); c.quadraticCurveTo(112, 112, 100, 188);
      c.quadraticCurveTo(88, 112, 12, 100); c.quadraticCurveTo(88, 88, 100, 12); c.fill(); },
    function (c) { ring(c, 100, 100, 80); oval(c, 100, 100, 36, 80, 0); line(c, 20, 100, 180, 100); line(c, 100, 20, 100, 180); },
    function (c) { page(c, 1); page(c, -1); },                                           /* education  */
    function (c) { var n = [[100, 36], [164, 78], [142, 158], [58, 158], [36, 78], [100, 104]];
      n.forEach(function (a, i) { line(c, a[0], a[1], 100, 104); if (i < 5) line(c, a[0], a[1], n[(i + 1) % 5][0], n[(i + 1) % 5][1]); });
      n.forEach(function (a) { disc(c, a[0], a[1], 17); }); },
    function (c) { [0, 1.047, -1.047].forEach(function (r) { oval(c, 100, 100, 86, 32, r); }); disc(c, 100, 100, 19); },
    function (c) { c.beginPath(); c.arc(100, 140, 52, Math.PI, 0); c.fill();              /* empowerment */
      for (var i = 0; i < 7; i++) { var a = Math.PI + (i / 6) * Math.PI;
        line(c, 100 + Math.cos(a) * 68, 140 + Math.sin(a) * 68, 100 + Math.cos(a) * 96, 140 + Math.sin(a) * 96); }
      line(c, 14, 162, 186, 162); }
  ];
  function disc(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  function ring(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
  function oval(c, x, y, a, b, rot) { c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.stroke(); }
  function line(c, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
  function poly(c, p) { c.beginPath(); p.forEach(function (q, i) { c[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); c.closePath(); c.fill(); }
  function page(c, s) { c.beginPath(); c.moveTo(100, 58); c.quadraticCurveTo(100 + s * 40, 30, 100 + s * 84, 46);
    c.lineTo(100 + s * 84, 150); c.quadraticCurveTo(100 + s * 40, 134, 100 + s * 6, 164); c.lineTo(100 + s * 6, 66); c.closePath(); c.fill(); }

  var N = 46, cache = [];
  function mask(i) {                        /* coverage 0..1 per grid cell */
    if (cache[i]) return cache[i];
    var cv = document.createElement('canvas'); cv.width = cv.height = N * 4;
    var c = cv.getContext('2d', { willReadFrequently: true });
    c.scale(N * 4 / 200, N * 4 / 200); c.fillStyle = c.strokeStyle = '#000'; c.lineWidth = 13; c.lineCap = 'round';
    SHAPES[i % SHAPES.length](c);
    var d = c.getImageData(0, 0, N * 4, N * 4).data, out = new Float32Array(N * N);
    for (var y = 0; y < N * 4; y++) for (var x = 0; x < N * 4; x++) out[(y >> 2) * N + (x >> 2)] += d[(y * N * 4 + x) * 4 + 3] / 255 / 16;
    return (cache[i] = out);
  }

  var tone = null;                          /* the current canvas controller */
  function smooth(v) { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); }
  function Tone(host) {
    var cv = host.querySelector('canvas'), g = cv.getContext('2d');
    var size = 0, raf = 0, pos = 0, px = -1e4, py = -1e4, colors = [];
    for (var y = 0; y < N; y++) {           /* coral at the bottom, lavender on top, like the hero */
      var k = y / (N - 1);
      colors.push('rgb(' + Math.round(150 + 105 * k) + ',' + Math.round(138 + 2 * k) + ',' + Math.round(222 - 118 * k) + ')');
    }
    function resize() {
      var w = host.clientWidth, dpr = Math.min(devicePixelRatio || 1, 2);
      if (!w || w === size) return;
      size = w; cv.width = cv.height = Math.round(w * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0); kick();
    }
    function draw() {                       /* one frame per change: the scroll is the animation */
      raf = 0;
      var i0 = Math.floor(pos), A = mask(i0), B = mask(Math.min(SHAPES.length - 1, i0 + 1));
      var f = smooth((pos - i0 - .18) / .64), step = size / N;
      g.clearRect(0, 0, size, size);
      for (var y = 0; y < N; y++) {
        g.fillStyle = colors[y];
        g.beginPath();
        for (var x = 0; x < N; x++) {
          var i = y * N + x, dx = x - N / 2 + .5, dy = y - N / 2 + .5;
          var e = calm.matches ? Math.round(f) : smooth(f * 1.6 - .6 * Math.sqrt(dx * dx + dy * dy) / (N * .71));
          var v = A[i] + (B[i] - A[i]) * e;
          var cx = (x + .5) * step, cy = (y + .5) * step, mx = cx - px, my = cy - py;
          var near = Math.max(0, 1 - (mx * mx + my * my) / (step * step * 36));
          var r = step * (.09 + .37 * v + .2 * near);
          g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, TAU);
        }
        g.fill();
      }
    }
    function kick() { if (!raf) raf = requestAnimationFrame(draw); }
    host.addEventListener('pointermove', function (e) { var b = cv.getBoundingClientRect(); px = e.clientX - b.left; py = e.clientY - b.top; kick(); });
    host.addEventListener('pointerleave', function () { px = py = -1e4; kick(); });
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host);
    resize();
    return { scrub: function (p) { if (Math.abs(p - pos) > .002) { pos = p; kick(); } } };
  }

  /* ============ Member card: a halftone portrait that appears as you "register" ============ */
  var card = null;
  function Card(el) {
    var name = el.querySelector('.ycName b'), id = el.querySelector('.ycBot code'), q = -1;
    function type(node, k, fill) {
      var full = node.dataset.full, n = Math.round(full.length * k);
      var out = full.slice(0, n) + full.slice(n).replace(/[^ -]/g, fill);
      if (node.textContent !== out) node.textContent = out;
    }
    el.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || calm.matches) return;
      var b = el.getBoundingClientRect();
      el.style.transform = 'perspective(1100px) rotateY(' + ((e.clientX - b.left) / b.width - .5) * 8 + 'deg) rotateX(' + (.5 - (e.clientY - b.top) / b.height) * 8 + 'deg)';
    });
    el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    return { set: function (v) {
      v = Math.round(v * 100) / 100;
      if (v === q) return;
      q = v;
      type(name, smooth(q / .3), '·');
      el.classList.toggle('s2', q > .34);
      type(id, smooth((q - .66) / .26), '–');
      el.classList.toggle('s3', q > .7);
      el.style.setProperty('--q', q);        /* the portrait develops with the steps */
    } };
  }

  /* ============ Demo: fixed 1040x660 desktop, scaled to fit ============ */
  var demoIO = null, demoRO = null;
  function fitDemo() {
    var box = landing.querySelector('.mac');
    if (!box) return;
    var screen = box.firstElementChild;
    var apply = function () { screen.style.transform = 'scale(' + (box.clientWidth / screen.offsetWidth) + ')'; };
    if (demoRO) demoRO.disconnect();
    demoRO = new ResizeObserver(apply); demoRO.observe(box); apply();
  }
  var TABS = ['register', 'register', 'dashboard', 'events', 'assistant', 'profile'];
  function demoStep(i) {
    var box = landing.querySelector('.mac');
    if (!box) return;
    var items = box.querySelectorAll('.macSide li'), map = [0, 1, 2, 3, 4, 5], cur = box.querySelector('.macCursor');
    items.forEach(function (li, k) { li.classList.toggle('on', k === map[i]); });
    box.querySelector('.macUrl b').textContent = '/' + TABS[i];
    var el = items[map[i]];
    if (el && cur) {
      var s = box.firstElementChild.getBoundingClientRect(), r = el.getBoundingClientRect(), k = s.width / box.firstElementChild.offsetWidth || 1;
      cur.style.transform = 'translate(' + ((r.left - s.left) / k + 96) + 'px,' + ((r.top - s.top) / k + 16) + 'px)';
    }
    var body = box.querySelector('#demoScreen');
    body.classList.remove('in'); void body.offsetWidth; body.classList.add('in');
  }

  /* ============ scroll stories: Programs and How it works ============ */
  var queued = false, lock = null;
  function clamp(v) { return Math.min(1, Math.max(0, v)); }
  function story() {
    queued = false;
    if (landing.hidden) return;
    var vh = innerHeight, sec = landing.querySelector('.secPrograms'), how = landing.querySelector('.howStory');
    if (!sec || !how) return;
    var r = sec.getBoundingClientRect(), h = how.getBoundingClientRect();
    if (r.bottom > 0 && r.top < vh) {
      var rows = sec.querySelectorAll('.progRow'), last = rows.length - 1;
      var pos = clamp(-r.top / Math.max(1, r.height - vh)) * last;
      rows.forEach(function (b, i) { b.style.setProperty('--w', Math.max(0, 1 - Math.abs(pos - i)).toFixed(3)); });
      if (tone) tone.scrub(pos);
      if (lock && (Math.abs(pos - lock.i) < .04 || performance.now() > lock.until)) lock = null;
      var want = Math.round(pos);
      if (!lock && !rows[want].classList.contains('on')) rows[want].click();
    }
    if (card && h.top < vh && h.bottom > 0) {
      var p = clamp((vh * .08 - h.top) / Math.max(1, h.height - vh + vh * .08));   /* step 1 starts as the section settles */
      var q = clamp(p / .9);
      card.set(q);
      how.querySelectorAll('.howStep').forEach(function (li, i) {
        var k = clamp(q * 3 - i);
        li.style.setProperty('--p', k.toFixed(3));
        li.classList.toggle('on', q * 3 >= i && (q * 3 < i + 1 || i === 2));
      });
    }
  }
  function queueStory() { if (!queued) { queued = true; requestAnimationFrame(story); } }
  window.addEventListener('scroll', queueStory, { passive: true });
  window.addEventListener('resize', queueStory);

  /* a real click on a row travels to that point of the story */
  landing.addEventListener('click', function (e) {
    var b = e.isTrusted && e.target.closest && e.target.closest('.progRow');
    if (!b) return;
    var sec = b.closest('.secPrograms'), rows = sec.querySelectorAll('.progRow'), i = +b.dataset.i;
    var top = sec.getBoundingClientRect().top + scrollY;
    lock = { i: i, until: performance.now() + 1600 };
    var y = top + i / (rows.length - 1) * (sec.offsetHeight - innerHeight);
    if (window.ylaScrollTo) window.ylaScrollTo(y); else scrollTo(0, y);
  });

  window.addEventListener('yla:track', function () {
    var n = landing.querySelector('.progNote');
    if (n) { n.classList.remove('in'); void n.offsetWidth; n.classList.add('in'); }
  });
  window.addEventListener('yla:demo', function (e) { demoStep(e.detail); });
  function init() {
    var host = landing.querySelector('.progArt');
    if (!host || host.__ready) return;      /* each rendered landing is wired once */
    host.__ready = true;
    tone = Tone(host);
    var yc = landing.querySelector('.yc');
    card = yc ? Card(yc) : null;
    fitDemo();
    requestAnimationFrame(function () { demoStep(0); story(); });
  }
  window.addEventListener('yla:render', function (e) {
    if (e.detail && e.detail.route !== 'home') return;
    init();
    queueStory();
  });
  init();                                    /* in case app.js rendered before this file ran */
})();
