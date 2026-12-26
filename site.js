/* YLA PROJECT — progressive UI enhancements, theme toggle, social prefill,
   work gallery, inline site CMS, and visitor AI key setup. */
(function () {
  'use strict';

  var L = function () { return document.documentElement.lang || 'en'; };

  /* safe image URL check for CSS url(...) and <img> src */
  function safeImgSrc(src) {
    var s = String(src || '').trim();
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(s)) return s;
    if (/^img\/[a-zA-Z0-9_./-]+$/.test(s) && s.indexOf('..') === -1) return s;
    return '';
  }

  /* ---------- social sign-in prefill ---------- */
  var TXT = {
    en: {
      cont: 'Continue with Google', tg: 'Continue with Telegram', or: 'or fill in the form',
      setup: 'Signing in with Google is not connected yet. Please fill in the form below.',
      filled: 'Signed in with Google. Your name and e-mail are filled in below — check them and finish the form.'
    },
    ru: {
      cont: 'Продолжить с Google', tg: 'Продолжить с Telegram', or: 'или заполните форму',
      setup: 'Вход через Google пока не подключён. Заполните, пожалуйста, форму ниже.',
      filled: 'Вход через Google выполнен. Имя и почта заполнены ниже — проверьте их и завершите форму.'
    },
    uz: {
      cont: 'Google bilan davom etish', tg: 'Telegram bilan davom etish', or: 'yoki formani to‘ldiring',
      setup: 'Google orqali kirish hali ulanmagan. Quyidagi formani to‘ldiring.',
      filled: 'Google orqali kirdingiz. Ism va e-pochta quyida to‘ldirildi — tekshiring va formani yakunlang.'
    }
  };
  var W = function () { return TXT[L()] || TXT.en; };

  var GSVG = '<svg viewBox="0 0 48 48" aria-hidden="true">' +
    '<path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.6 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.3 17.6 9.5 24 9.5z"/>' +
    '<path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.2-.4-4.6H24v9.1h12.4c-.5 2.9-2.2 5.3-4.6 7l7.6 5.9c4.4-4.1 6.7-10.1 6.7-17.4z"/>' +
    '<path fill="#FBBC05" d="M10.4 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.8-6.1z"/>' +
    '<path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.9l-7.6-5.9c-2.1 1.4-4.8 2.3-8.3 2.3-6.4 0-11.7-3.8-13.6-9.8l-7.8 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
  var TSVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#2AABEE" d="M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm5.6 8.2-1.9 8.9c-.1.6-.5.8-1 .5l-2.8-2.1-1.4 1.3c-.2.2-.3.3-.6.3l.2-3 5.4-4.9c.2-.2 0-.3-.4-.1l-6.7 4.2-2.9-.9c-.6-.2-.6-.6.1-.9l11.3-4.4c.5-.2 1 .1.7 1.1z"/></svg>';

  function prefill(p) {
    var f = document.querySelector('form[data-form="register"]');
    if (!f || !p) return;
    var set = function (n, v) { var el = f.querySelector('[name="' + n + '"]'); if (el && v && !el.value) el.value = v; };
    set('firstName', p.given_name);
    set('lastName', p.family_name);
    set('email', p.email);
    var box = f.querySelector('.ssoBox');
    if (box && !box.querySelector('.ssoOk')) {
      var ok = document.createElement('p'); ok.className = 'ssoOk'; ok.textContent = W().filled;
      box.appendChild(ok);
    }
  }

  function onGoogle(res) {
    try {
      var b = res.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      var bin = atob(b);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var json = new TextDecoder().decode(bytes);
      prefill(JSON.parse(json));
    } catch (e) {}
  }
  window.ylaGoogleCallback = onGoogle;

  var gsiLoaded = false;
  function loadGsi(cb) {
    if (gsiLoaded) return cb();
    var s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.defer = true;
    s.onload = function () { gsiLoaded = true; cb(); };
    document.head.appendChild(s);
  }

  function showSsoNote(box) {
    if (box.querySelector('.ssoNote')) return;
    var p = document.createElement('p'); p.className = 'ssoNote';
    p.textContent = W().setup;
    box.appendChild(p);
  }

  function sso() {
    var f = document.querySelector('form[data-form="register"]');
    if (!f || f.querySelector('.ssoBox')) return;

    var box = document.createElement('div'); box.className = 'ssoBox';
    var row = document.createElement('div'); row.className = 'ssoRow';

    var g = document.createElement('button');
    g.type = 'button'; g.className = 'ssoBtn'; g.setAttribute('aria-label', W().cont);
    g.innerHTML = GSVG + '<span>' + W().cont + '</span>';
    g.addEventListener('click', function () {
      var id = window.YLA_GOOGLE_CLIENT_ID;
      if (!id) { showSsoNote(box); return; }
      loadGsi(function () {
        try {
          google.accounts.id.initialize({ client_id: id, callback: onGoogle });
          google.accounts.id.prompt();
        } catch (e) { showSsoNote(box); }
      });
    });
    row.appendChild(g);

    var tg = document.createElement('button');
    tg.type = 'button'; tg.className = 'ssoBtn'; tg.setAttribute('aria-label', W().tg);
    tg.innerHTML = TSVG + '<span>' + W().tg + '</span>';
    tg.addEventListener('click', function () {
      var bot = window.YLA_TELEGRAM_BOT;
      if (!bot) { showSsoNote(box); return; }
      window.open('https://oauth.telegram.org/auth?bot_id=' + encodeURIComponent(bot), '_blank', 'noopener');
    });
    row.appendChild(tg);

    var div = document.createElement('div'); div.className = 'ssoDiv';
    var divSpan = document.createElement('span'); divSpan.textContent = W().or;
    div.appendChild(divSpan);

    box.appendChild(row); box.appendChild(div);

    var h = f.querySelector('h2');
    if (h && h.nextSibling) f.insertBefore(box, h.nextSibling); else f.insertBefore(box, f.firstChild);
  }

  /* ---------- theme toggle ---------- */
  var SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.3A8.5 8.5 0 1 1 9.7 3.5a6.8 6.8 0 0 0 10.8 10.8z"/></svg>';
  var TH = { en: { dark: 'Dark', light: 'Light' }, ru: { dark: 'Тёмная', light: 'Светлая' }, uz: { dark: 'Tungi', light: 'Kunduzgi' } };

  function curTheme() { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function paintToggle(b) {
    var t = curTheme(), w = TH[L()] || TH.en;
    var label = t === 'dark' ? w.light : w.dark;
    b.innerHTML = (t === 'dark' ? SUN : MOON) + '<span></span>';
    b.querySelector('span').textContent = label;
    b.setAttribute('aria-label', label);
    b.setAttribute('title', label);
  }
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('yla-theme', t); } catch (e) {}
    document.querySelectorAll('.thBtn').forEach(paintToggle);
    if (window.YLA_STAGE) window.YLA_STAGE.mount();
  }
  function mkToggle() {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'thBtn';
    paintToggle(b);
    b.addEventListener('click', function () { setTheme(curTheme() === 'dark' ? 'light' : 'dark'); });
    return b;
  }
  function toggles() {
    var top = document.querySelector('.top .in');
    if (top && !top.querySelector('.thBtn')) {
      var lang = top.querySelector('.lang');
      if (lang) top.insertBefore(mkToggle(), lang); else top.appendChild(mkToggle());
    }
    var mb = document.querySelector('.mbar');
    if (mb && !mb.querySelector('.thBtn')) mb.appendChild(mkToggle());
    var sd = document.querySelector('.side');
    if (sd && !sd.querySelector('.thBtn')) {
      var br = sd.querySelector('.brand');
      var at = br ? br.nextElementSibling : null;
      if (at) sd.insertBefore(mkToggle(), at); else sd.appendChild(mkToggle());
    }
    document.querySelectorAll('.thBtn').forEach(paintToggle);
  }

  /* ---------- split auth card ---------- */
  var AUTH = {
    en: {
      h: 'Join a community that backs you.',
      a: 'Pick the directions you want to grow in',
      b: 'Mentors, events and opportunities find you',
      c: 'Calculators, the AI assistant and study tools',
      sub: 'Takes under a minute. Your name and one way to reach you.'
    },
    ru: {
      h: 'Присоединяйтесь к сообществу, которое поддержит.',
      a: 'Выберите направления, в которых хотите расти',
      b: 'Менторы, мероприятия и возможности найдут вас',
      c: 'Калькуляторы, ИИ-помощник и учебные инструменты',
      sub: 'Меньше минуты. Имя и один способ связи.'
    },
    uz: {
      h: 'Sizni qo‘llab-quvvatlaydigan hamjamiyatga qo‘shiling.',
      a: 'O‘smoqchi bo‘lgan yo‘nalishlaringizni tanlang',
      b: 'Mentorlar, tadbirlar va imkoniyatlar o‘zi topadi',
      c: 'Kalkulyatorlar, sun’iy intellekt yordamchisi va o‘quv vositalari',
      sub: 'Bir daqiqadan kam. Ismingiz va bitta bog‘lanish usuli.'
    }
  };
  function authLayout() {
    var form = document.querySelector('form[data-form="register"]');
    var shell = document.querySelector('.shell');
    var main = document.querySelector('.main');
    if (!form || !shell || !main) { if (shell) shell.classList.remove('authMode'); return; }
    shell.classList.add('authMode');
    if (main.querySelector('.authCard')) return;
    var w = AUTH[L()] || AUTH.en, li = L() === 'ru' ? 1 : L() === 'uz' ? 2 : 0;
    var yourName = ['Your name', 'Ваше имя', 'Ismingiz'][li];
    var card = document.createElement('div'); card.className = 'authCard';

    var side = document.createElement('aside'); side.className = 'authSide';
    side.innerHTML = '<a class="aBrand" href="#home"><span class="crest" aria-hidden="true"></span>YLA PROJECT</a>' +
      '<h2></h2><div class="aStage"></div><p class="aSub"></p>';
    side.querySelector('h2').innerHTML = [
      'Join a community <em>that backs you.</em>',
      'Сообщество, <em>которое поддержит.</em>',
      'Sizni qo‘llaydigan <em>hamjamiyat.</em>'][li];
    side.querySelector('.aSub').textContent = w.a + ' · ' + w.c;

    /* the member card fills in as the person types */
    if (window.storyCard) {
      var stage = side.querySelector('.aStage');
      stage.innerHTML = window.storyCard({ firstName: yourName, lastName: '', directions: [], email: '', registeredAt: Date.now() })
        .replace('class="yc"', 'class="yc still s2 s3" style="--q:1"');
      stage.querySelector('.ycBot code').textContent = 'YLA-' + new Date().getFullYear() + '-······';
      var name = stage.querySelector('.ycName b');
      form.addEventListener('input', function () {
        var v = [form.firstName && form.firstName.value, form.lastName && form.lastName.value].join(' ').trim();
        name.textContent = v || yourName;
        name.classList.toggle('long', v.length > 17);
      });
    }

    var body = document.createElement('div'); body.className = 'authBody';
    var inner = document.createElement('div'); inner.className = 'authInner';
    var tools = document.createElement('div'); tools.className = 'authTools';
    var back = document.createElement('a'); back.href = '#home'; back.className = 'authBack';
    back.textContent = '← ' + ['Home', 'На главную', 'Bosh sahifa'][li];
    var lang = document.createElement('div'); lang.className = 'lang';
    ['EN', 'RU', 'UZ'].forEach(function (n, k) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = n;
      b.dataset.act = 'lang'; b.dataset.l = k; if (k === li) b.className = 'on';
      b.setAttribute('aria-pressed', k === li); lang.appendChild(b);
    });
    tools.appendChild(back); tools.appendChild(mkToggle()); tools.appendChild(lang);
    var sub = main.querySelector('.ph p');
    if (sub) sub.textContent = w.sub;
    while (main.firstChild) inner.appendChild(main.firstChild);
    var note = document.createElement('p'); note.className = 'authNote';
    note.textContent = [
      'Already a member? Your profile opens by itself on the device where you joined.',
      'Уже участник? Профиль откроется сам на устройстве, где вы регистрировались.',
      'A’zomisiz? Profil ro‘yxatdan o‘tgan qurilmangizda o‘zi ochiladi.'][li];
    inner.appendChild(note);
    body.appendChild(tools); body.appendChild(inner);
    card.appendChild(side); card.appendChild(body);
    main.appendChild(card);
  }

  /* ---------- contact method chooser ---------- */
  function contactTabs() {
    var box = document.querySelector('.contactBox');
    if (!box || box.dataset.wired) return;
    box.dataset.wired = '1';
    var pick = function (k) {
      box.querySelectorAll('.contactTabs button').forEach(function (b) {
        var on = b.dataset.cm === k;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on);
      });
      box.querySelectorAll('.cmF').forEach(function (f) { f.hidden = (f.dataset.cm !== k); });
    };
    box.querySelectorAll('.contactTabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        pick(b.dataset.cm);
        var i = box.querySelector('.cmF[data-cm="' + b.dataset.cm + '"] input');
        if (i) i.focus();
      });
    });
    var pre = 'email';
    ['telegram', 'phone', 'email'].forEach(function (k) {
      var i = box.querySelector('.cmF[data-cm="' + k + '"] input');
      if (i && i.value.trim()) pre = k;
    });
    pick(pre);
  }

  /* ---------- our work gallery + accessible lightbox ---------- */
  var WORK = {
    en: { k: 'OUR WORK', t: 'What we actually do', p: 'Photographs from our own events, volunteering days and visits. Not stock images.', alt: 'YLA PROJECT volunteers at work' },
    ru: { k: 'НАША РАБОТА', t: 'Чем мы занимаемся на деле', p: 'Фотографии с наших мероприятий, волонтёрских дней и выездов. Не стоковые снимки.', alt: 'Волонтёры YLA PROJECT за работой' },
    uz: { k: 'BIZNING ISHIMIZ', t: 'Biz aslida nima qilamiz', p: 'Tadbirlarimiz, ko‘ngilli kunlari va tashriflardan suratlar. Stok rasmlar emas.', alt: 'YLA PROJECT ko‘ngillilari ish vaqtida' }
  };
  var EXT = ['jpg', 'jpeg', 'png', 'webp'];

  function lightbox(src, alt) {
    var safe = safeImgSrc(src);
    if (!safe) return;
    var prevFocus = document.activeElement;
    var lb = document.createElement('div');
    lb.className = 'workLb';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', alt || 'Photo preview');
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.textContent = '×';
    var big = document.createElement('img');
    big.src = safe;
    big.alt = alt || '';
    lb.appendChild(closeBtn);
    lb.appendChild(big);

    function close() {
      document.removeEventListener('keydown', onKey);
      lb.remove();
      if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }

    lb.addEventListener('click', function (e) { if (e.target === lb || e.target === closeBtn) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(lb);
    closeBtn.focus();
  }

  function gallery() {
    var landing = document.getElementById('landing');
    if (!landing || landing.hidden || landing.querySelector('.workSec')) return;
    var demo = document.getElementById('demo');
    if (!demo) return;
    var work = cGetRaw('photo.work');
    var w = WORK[L()] || WORK.en;
    var sec = document.createElement('section');
    sec.className = 'sec workSec';
    sec.innerHTML = '<div class="in"><div class="split2"><div><p class="kick"></p><h2></h2></div>' +
      '<p class="mute"></p></div><div class="workGrid"></div></div>';
    sec.querySelector('.kick').textContent = w.k;
    sec.querySelector('h2').textContent = w.t;
    sec.querySelector('.mute').textContent = w.p;
    var grid = sec.querySelector('.workGrid');

    if (work && work.length) {
      sec.dataset.keep = '1';
      demo.parentNode.insertBefore(sec, demo.nextSibling);
      applyPhotos();
      return;
    }

    /* Probe img/work/1.* first; only check 2..12 if 1.* exists so an empty folder does not trigger 48 404s */
    function loadAt(n, onFound, onMissing) {
      var fig = document.createElement('figure'); fig.className = 'workTile';
      var im = document.createElement('img');
      im.loading = 'lazy'; im.alt = w.alt;
      var e = 0;
      im.onerror = function () {
        e++;
        if (e < EXT.length) im.src = 'img/work/' + n + '.' + EXT[e];
        else { fig.remove(); if (onMissing) onMissing(); }
      };
      im.onload = function () {
        fig.tabIndex = 0;
        fig.setAttribute('role', 'button');
        fig.addEventListener('click', function () { lightbox(im.src, im.alt); });
        fig.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); lightbox(im.src, im.alt); } });
        if (onFound) onFound();
      };
      im.src = 'img/work/' + n + '.' + EXT[0];
      fig.appendChild(im);
      grid.appendChild(fig);
    }

    loadAt(1, function () {
      sec.dataset.keep = '1';
      demo.parentNode.insertBefore(sec, demo.nextSibling);
      for (var i = 2; i <= 12; i++) loadAt(i);
    }, function () {
      if (!sec.dataset.keep) sec.remove();
    });
  }

  /* ---------- admin sign out & header entry ---------- */
  function adminOut() {
    if (!/[?&]admin\b/.test(location.search)) return;
    var ph = document.querySelector('.ph');
    if (!ph || ph.querySelector('.adminOut')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'adminOut';
    b.textContent = ({ en: 'Sign out', ru: 'Выйти', uz: 'Chiqish' })[L()] || 'Sign out';
    b.addEventListener('click', function () { if (window.ylaAdminSignOut) window.ylaAdminSignOut(); });
    ph.appendChild(b);
  }

  function adminLink() {
    if (!/[?&]admin\b/.test(location.search)) return;
    var host = document.querySelector('.top .in');
    if (!host || host.querySelector('.adminLink')) return;
    var a = document.createElement('a');
    a.className = 'adminLink';
    a.href = '#admin';
    a.textContent = ({ en: 'Admin', ru: 'Админ', uz: 'Admin' })[L()] || 'Admin';
    var lang = host.querySelector('.lang');
    if (lang) host.insertBefore(a, lang); else host.appendChild(a);
  }

  /* ---------- hero artwork ---------- */
  function heroArt() {
    var hero = safeImgSrc(cGetRaw('photo.hero'));
    var art = document.querySelector('.heroArt');
    if (art && hero) {
      art.style.backgroundImage = 'url("' + hero + '")';
      art.classList.add('on');
      var h = document.querySelector('.heroStage');
      if (h) h.classList.add('hasArt');
    }
  }

  /* =========================================================================
     SITE CONTENT: admin-editable text and photos (content.json + localStorage)
     ========================================================================= */
  var CKEY = 'yla-content-v1';
  var baseContent = {};
  var localContent = {};
  try { localContent = JSON.parse(localStorage.getItem(CKEY) || '{}') || {}; } catch (e) { localContent = {}; }

  function contentAll() {
    var out = {};
    Object.keys(baseContent).forEach(function (k) { out[k] = baseContent[k]; });
    Object.keys(localContent).forEach(function (k) { out[k] = localContent[k]; });
    return out;
  }
  function cGet(key) {
    var all = contentAll(), lang = L(), v = all[key];
    if (!v) return null;
    if (typeof v === 'string') return v;
    return v[lang] || v.en || null;
  }
  function cSet(key, lang, val) {
    if (!localContent[key] || typeof localContent[key] === 'string') localContent[key] = {};
    localContent[key][lang] = val;
    if (!val) delete localContent[key][lang];
    if (!Object.keys(localContent[key]).length) delete localContent[key];
    try { localStorage.setItem(CKEY, JSON.stringify(localContent)); } catch (e) {
      alert('Storage is full. Large photos use a lot of space; try smaller files.');
    }
  }
  function cSetRaw(key, val) {
    if (val) localContent[key] = val; else delete localContent[key];
    try { localStorage.setItem(CKEY, JSON.stringify(localContent)); } catch (e) {
      alert('Storage is full. Large photos use a lot of space; try smaller files.');
    }
  }
  function cGetRaw(k) {
    return localContent[k] !== undefined ? localContent[k] : baseContent[k];
  }

  function applyContent() {
    document.querySelectorAll('[data-c]').forEach(function (el) {
      var v = cGet(el.dataset.c);
      if (v != null && el.textContent !== v) el.textContent = v;
    });
  }

  function readImage(file, maxW, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var im = new Image();
      im.onload = function () {
        var w = im.width, h = im.height;
        if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(im, 0, 0, w, h);
        cb(cv.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = function () { cb(null); };
      im.src = fr.result;
    };
    fr.onerror = function () { cb(null); };
    fr.readAsDataURL(file);
  }

  var FIELDS = [
    ['hero.kick', { en: 'Hero label', ru: 'Надпись над заголовком', uz: 'Sarlavha ustidagi yozuv' }],
    ['hero.a', { en: 'Headline, first part', ru: 'Заголовок, первая часть', uz: 'Sarlavha, birinchi qism' }],
    ['hero.b', { en: 'Headline, coloured', ru: 'Заголовок, цветная часть', uz: 'Sarlavha, rangli qism' }],
    ['hero.lede', { en: 'Hero sentence', ru: 'Фраза под заголовком', uz: 'Sarlavha ostidagi jumla' }],
    ['programs.kick', { en: 'Programs label', ru: 'Надпись «Программы»', uz: 'Dasturlar yozuvi' }],
    ['programs.title', { en: 'Programs heading', ru: 'Заголовок программ', uz: 'Dasturlar sarlavhasi' }],
    ['programs.text', { en: 'Programs paragraph', ru: 'Текст о программах', uz: 'Dasturlar matni' }],
    ['steps.title', { en: 'Steps heading', ru: 'Заголовок «Три шага»', uz: 'Uch qadam sarlavhasi' }],
    ['tools.title', { en: 'Tools heading', ru: 'Заголовок «Инструменты»', uz: 'Vositalar sarlavhasi' }],
    ['cta.title', { en: 'Closing heading', ru: 'Заголовок внизу', uz: 'Pastki sarlavha' }],
    ['cta.text', { en: 'Closing sentence', ru: 'Фраза внизу', uz: 'Pastki jumla' }]
  ];
  var DIRIDS = ['mentor', 'lead', 'start', 'intl', 'edu', 'net', 'res', 'emp'];
  var SW = {
    en: {
      h: 'Site text & photos', p: 'Edit what the page says and the photos it shows. Changes save in this browser. To make them real for every visitor, press Export and commit the file.',
      txt: 'Page text', dirs: 'The eight directions', pics: 'Photos', hero: 'Hero photo', work: 'Our work gallery',
      add: 'Add photos', rm: 'Remove', exp: 'Export content.json', imp: 'Import content.json', reset: 'Undo my changes',
      lang: 'Editing language', empty: 'leave empty to keep the original', saved: 'Saved',
      note: 'Photos are shrunk to 1600px and stored in this browser. Keep the gallery under about 10 photos.'
    },
    ru: {
      h: 'Тексты и фото', p: 'Меняйте тексты страницы и фотографии. Изменения сохраняются в этом браузере. Чтобы их увидели все, нажмите «Экспорт» и загрузите файл в репозиторий.',
      txt: 'Тексты страницы', dirs: 'Восемь направлений', pics: 'Фотографии', hero: 'Фото в шапке', work: 'Галерея «Наша работа»',
      add: 'Добавить фото', rm: 'Удалить', exp: 'Экспорт content.json', imp: 'Импорт content.json', reset: 'Отменить мои правки',
      lang: 'Язык редактирования', empty: 'оставьте пустым, чтобы сохранить оригинал', saved: 'Сохранено',
      note: 'Фото уменьшаются до 1600px и хранятся в браузере. Держите в галерее примерно до 10 фото.'
    },
    uz: {
      h: 'Matn va suratlar', p: 'Sahifa matnlari va suratlarini o‘zgartiring. O‘zgarishlar shu brauzerda saqlanadi. Hamma ko‘rishi uchun «Eksport» bosing va faylni repozitoriyga qo‘shing.',
      txt: 'Sahifa matni', dirs: 'Sakkiz yo‘nalish', pics: 'Suratlar', hero: 'Sarlavha surati', work: '«Bizning ishimiz» galereyasi',
      add: 'Surat qo‘shish', rm: 'O‘chirish', exp: 'content.json eksport', imp: 'content.json import', reset: 'Mening tahrirlarimni bekor qilish',
      lang: 'Tahrir tili', empty: 'aslini saqlash uchun bo‘sh qoldiring', saved: 'Saqlandi',
      note: 'Suratlar 1600px gacha kichraytiriladi va brauzerda saqlanadi. Galereyada taxminan 10 tagacha surat saqlang.'
    }
  };

  function siteTab() {
    var host = document.getElementById('adSite');
    if (!host || host.dataset.built) return;
    host.dataset.built = '1';
    var w = SW[L()] || SW.en;
    var editLang = L();

    host.innerHTML =
      '<div class="cmsHead"><h3></h3><p></p></div>' +
      '<div class="cmsBar"><label class="cmsLang"><span></span>' +
      '<select><option value="en">English</option><option value="ru">Русский</option><option value="uz">O‘zbekcha</option></select>' +
      '</label>' +
      '<button type="button" class="btn sm cmsExp"></button>' +
      '<label class="btn ghost sm cmsImp"><span></span><input type="file" accept="application/json" hidden></label>' +
      '<button type="button" class="btn ghost sm cmsReset"></button>' +
      '<span class="cmsMsg"></span></div>' +
      '<h4 class="cmsH"></h4><div class="cmsGrid cmsText"></div>' +
      '<h4 class="cmsH cmsHdirs"></h4><div class="cmsGrid cmsDirs"></div>' +
      '<h4 class="cmsH cmsHpics"></h4><p class="cmsNote"></p>' +
      '<div class="cmsPics"></div>';

    host.querySelector('.cmsHead h3').textContent = w.h;
    host.querySelector('.cmsHead p').textContent = w.p;
    host.querySelector('.cmsLang span').textContent = w.lang;
    host.querySelector('.cmsExp').textContent = w.exp;
    host.querySelector('.cmsImp span').textContent = w.imp;
    host.querySelector('.cmsReset').textContent = w.reset;
    host.querySelector('.cmsH').textContent = w.txt;
    host.querySelector('.cmsHdirs').textContent = w.dirs;
    host.querySelector('.cmsHpics').textContent = w.pics;
    host.querySelector('.cmsNote').textContent = w.note;

    var msg = host.querySelector('.cmsMsg');
    function flash() { msg.textContent = w.saved; setTimeout(function () { msg.textContent = ''; }, 1400); }

    function field(key, label, box) {
      var lab = document.createElement('label');
      lab.className = 'cmsF';
      lab.innerHTML = '<span></span><input type="text">';
      lab.querySelector('span').textContent = label;
      var inp = lab.querySelector('input');
      inp.value = (localContent[key] && localContent[key][editLang]) || '';
      inp.placeholder = w.empty;
      inp.addEventListener('input', function () {
        cSet(key, editLang, inp.value.trim());
        applyContent();
        flash();
      });
      box.appendChild(lab);
    }

    function buildFields() {
      var tb = host.querySelector('.cmsText'); tb.innerHTML = '';
      FIELDS.forEach(function (f) { field(f[0], f[1][editLang] || f[1].en, tb); });
      var db = host.querySelector('.cmsDirs'); db.innerHTML = '';
      DIRIDS.forEach(function (id, n) {
        field('dir.' + id + '.name', (n + 1) + '. ' + id, db);
        field('dir.' + id + '.tag', (n + 1) + '. ' + id + ' — tagline', db);
      });
    }
    buildFields();

    host.querySelector('.cmsLang select').value = editLang;
    host.querySelector('.cmsLang select').addEventListener('change', function (e) {
      editLang = e.target.value; buildFields();
    });

    function buildPics() {
      var box = host.querySelector('.cmsPics'); box.innerHTML = '';

      var heroWrap = document.createElement('div'); heroWrap.className = 'cmsPicRow';
      var hl = document.createElement('b'); hl.textContent = w.hero; heroWrap.appendChild(hl);
      var hImg = document.createElement('div'); hImg.className = 'cmsThumb big';
      var heroSrc = safeImgSrc(localContent['photo.hero'] || baseContent['photo.hero']);
      if (heroSrc) hImg.style.backgroundImage = 'url("' + heroSrc + '")';
      heroWrap.appendChild(hImg);
      var hAdd = document.createElement('label'); hAdd.className = 'btn ghost sm';
      hAdd.innerHTML = '<span></span><input type="file" accept="image/*" hidden>';
      hAdd.querySelector('span').textContent = w.add;
      hAdd.querySelector('input').addEventListener('change', function (e) {
        var f = e.target.files[0]; if (!f) return;
        readImage(f, 1600, function (url) {
          if (!url) return;
          cSetRaw('photo.hero', url); buildPics(); applyPhotos(); flash();
        });
      });
      heroWrap.appendChild(hAdd);
      if (heroSrc) {
        var hRm = document.createElement('button');
        hRm.type = 'button'; hRm.className = 'btn ghost sm'; hRm.textContent = w.rm;
        hRm.addEventListener('click', function () { cSetRaw('photo.hero', null); buildPics(); applyPhotos(); flash(); });
        heroWrap.appendChild(hRm);
      }
      box.appendChild(heroWrap);

      var gw = document.createElement('div'); gw.className = 'cmsPicRow';
      var gl = document.createElement('b'); gl.textContent = w.work; gw.appendChild(gl);
      var list = (localContent['photo.work'] || baseContent['photo.work'] || []).slice();
      var strip = document.createElement('div'); strip.className = 'cmsStrip';
      list.forEach(function (src, n) {
        var safe = safeImgSrc(src);
        if (!safe) return;
        var t = document.createElement('div'); t.className = 'cmsThumb';
        t.style.backgroundImage = 'url("' + safe + '")';
        var x = document.createElement('button');
        x.type = 'button'; x.className = 'cmsX'; x.textContent = '×';
        x.setAttribute('aria-label', w.rm);
        x.addEventListener('click', function () {
          list.splice(n, 1); cSetRaw('photo.work', list.length ? list : null);
          buildPics(); applyPhotos(); flash();
        });
        t.appendChild(x); strip.appendChild(t);
      });
      gw.appendChild(strip);
      var gAdd = document.createElement('label'); gAdd.className = 'btn ghost sm';
      gAdd.innerHTML = '<span></span><input type="file" accept="image/*" multiple hidden>';
      gAdd.querySelector('span').textContent = w.add;
      gAdd.querySelector('input').addEventListener('change', function (e) {
        var files = Array.from(e.target.files), left = files.length;
        if (!left) return;
        files.forEach(function (f) {
          readImage(f, 1600, function (url) {
            if (url) list.push(url);
            if (--left === 0) { cSetRaw('photo.work', list); buildPics(); applyPhotos(); flash(); }
          });
        });
      });
      gw.appendChild(gAdd);
      box.appendChild(gw);
    }
    buildPics();

    host.querySelector('.cmsExp').addEventListener('click', function () {
      var blob = new Blob([JSON.stringify(localContent, null, 1)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'content.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    });
    host.querySelector('.cmsImp input').addEventListener('change', function (e) {
      var f = e.target.files[0]; if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var j = JSON.parse(fr.result);
          localContent = j && typeof j === 'object' ? j : {};
          localStorage.setItem(CKEY, JSON.stringify(localContent));
          host.dataset.built = ''; host.innerHTML = '';
          siteTab(); applyContent(); applyPhotos();
        } catch (err) { alert('That file is not valid content.json'); }
      };
      fr.readAsText(f);
      e.target.value = '';
    });
    host.querySelector('.cmsReset').addEventListener('click', function () {
      if (!confirm('Undo every change you made in this browser?')) return;
      localContent = {};
      try { localStorage.removeItem(CKEY); } catch (e) {}
      host.dataset.built = ''; host.innerHTML = '';
      siteTab(); applyContent(); applyPhotos();
    });
  }

  function applyPhotos() {
    var hero = safeImgSrc(cGetRaw('photo.hero'));
    var art = document.querySelector('.heroArt');
    if (art && hero) {
      art.style.backgroundImage = 'url("' + hero + '")';
      art.classList.add('on');
      var h = document.querySelector('.heroStage');
      if (h) h.classList.add('hasArt');
    }
    var work = cGetRaw('photo.work');
    var grid = document.querySelector('.workGrid');
    if (grid && work && work.length) {
      grid.innerHTML = '';
      work.forEach(function (src) {
        var safe = safeImgSrc(src);
        if (!safe) return;
        var fig = document.createElement('figure'); fig.className = 'workTile'; fig.tabIndex = 0; fig.setAttribute('role', 'button');
        var im = document.createElement('img'); im.src = safe; im.alt = '';
        var open = function () { lightbox(safe, ''); };
        fig.addEventListener('click', open);
        fig.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); } });
        fig.appendChild(im); grid.appendChild(fig);
      });
      var sec = document.querySelector('.workSec');
      if (sec) sec.dataset.keep = '1';
    }
  }

  function publishData(data) {
    var SKEY = 'yla-standalone-v1', store;
    try { store = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (e) { return; }
    var touched = false;
    Object.keys(data).forEach(function (col) {
      var keys = Object.keys(store).filter(function (k) {
        return k.indexOf(col + '/') === 0 && k.split('/').length === 2;
      });
      var allSamples = keys.every(function (k) { return store[k] && store[k].sample; });
      if (!allSamples) return;
      keys.forEach(function (k) { delete store[k]; });
      (data[col] || []).forEach(function (it) {
        var o = {}; Object.keys(it).forEach(function (f) { if (f !== 'id') o[f] = it[f]; });
        store[col + '/' + (it.id || ('p' + Math.random().toString(36).slice(2, 9)))] = o;
      });
      touched = true;
    });
    if (!touched) return;
    try { localStorage.setItem(SKEY, JSON.stringify(store)); } catch (e) {}
    try {
      if (!sessionStorage.getItem('yla-pub-applied')) {
        sessionStorage.setItem('yla-pub-applied', '1');
        location.reload();
      }
    } catch (e) {}
  }

  fetch('content.json', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) {
      if (!j || typeof j !== 'object') return;
      baseContent = j.text || {};
      if (j.photos) {
        if (j.photos.hero && baseContent['photo.hero'] === undefined) baseContent['photo.hero'] = j.photos.hero;
        if (j.photos.work && baseContent['photo.work'] === undefined) baseContent['photo.work'] = j.photos.work;
      }
      if (j.data) publishData(j.data);
      applyContent(); applyPhotos();
    })
    .catch(function () {});

  /* ---------- visitor Google AI key panel ---------- */
  var AIW = {
    en: {
      t: 'Connect your own AI key', p: 'This site has no server of its own, so the assistant runs on your free Google AI key. It is stored only in this browser and goes only to Google. YLA never sees it and pays nothing.',
      get: 'Get a free key', step: 'Open Google AI Studio, press Create API key, copy it and paste it here. It takes a minute.',
      ph: 'AIza…', go: 'Connect', on: 'Connected. Ask anything below.', off: 'Disconnect',
      bad: 'The key was not accepted. Check that you copied it fully.', chk: 'Checking…',
      rate: 'Google is rate limiting. Wait a minute and try again.', net: 'No connection to Google.'
    },
    ru: {
      t: 'Подключите свой ключ', p: 'У сайта нет своего сервера, поэтому помощник работает на вашем бесплатном ключе Google AI. Ключ хранится только в этом браузере и уходит только в Google. YLA его не видит и ни за что не платит.',
      get: 'Получить бесплатный ключ', step: 'Откройте Google AI Studio, нажмите Create API key, скопируйте и вставьте сюда. Займёт минуту.',
      ph: 'AIza…', go: 'Подключить', on: 'Подключено. Спрашивайте ниже.', off: 'Отключить',
      bad: 'Ключ не принят. Проверьте, что скопировали его целиком.', chk: 'Проверяю…',
      rate: 'Google ограничил частоту. Подождите минуту.', net: 'Нет связи с Google.'
    },
    uz: {
      t: 'O‘z kalitingizni ulang', p: 'Saytning o‘z serveri yo‘q, shuning uchun yordamchi sizning bepul Google AI kalitingizda ishlaydi. Kalit faqat shu brauzerda saqlanadi va faqat Google ga boradi. YLA uni ko‘rmaydi va hech narsa to‘lamaydi.',
      get: 'Bepul kalit olish', step: 'Google AI Studio ni oching, Create API key bosing, nusxalab bu yerga joylashtiring. Bir daqiqa.',
      ph: 'AIza…', go: 'Ulash', on: 'Ulandi. Quyida so‘rang.', off: 'Uzish',
      bad: 'Kalit qabul qilinmadi. To‘liq nusxalaganingizni tekshiring.', chk: 'Tekshirilmoqda…',
      rate: 'Google so‘rovlarni cheklamoqda. Bir daqiqa kuting.', net: 'Google bilan aloqa yo‘q.'
    }
  };

  function aiKeyPanel() {
    var A = window.YLA_AI;
    var host = document.querySelector('.main');
    if (!A || !host) return;
    if (location.hash.replace('#', '') !== 'assistant') return;
    if (host.querySelector('.aiKey')) return;
    if (host.querySelector('.empty')) return;
    if (window.claude && window.claude.__real) return;

    var w = AIW[L()] || AIW.en;
    var box = document.createElement('div');
    box.className = 'aiKey card';
    box.innerHTML =
      '<h3></h3><p class="k1"></p>' +
      '<div class="aiRow">' +
      '<input type="password" autocomplete="off" spellcheck="false">' +
      '<button type="button" class="btn sm aiGo"></button>' +
      '<button type="button" class="btn ghost sm aiOff" hidden></button>' +
      '</div>' +
      '<p class="aiMsg"></p>' +
      '<p class="k2"><a target="_blank" rel="noopener"></a> — <span></span></p>';

    box.querySelector('h3').textContent = w.t;
    box.querySelector('.k1').textContent = w.p;
    var inp = box.querySelector('input');
    inp.placeholder = w.ph;
    inp.setAttribute('aria-label', w.t);
    var go = box.querySelector('.aiGo'); go.textContent = w.go;
    var off = box.querySelector('.aiOff'); off.textContent = w.off;
    var msg = box.querySelector('.aiMsg');
    var link = box.querySelector('.k2 a');
    link.href = A.keyUrl; link.textContent = w.get;
    box.querySelector('.k2 span').textContent = w.step;

    function paint() {
      var has = A.hasKey();
      off.hidden = !has;
      inp.value = '';
      inp.hidden = has;
      go.hidden = has;
      msg.style.color = has ? 'var(--ok)' : 'var(--mute)';
      msg.textContent = has ? w.on : '';
      box.classList.toggle('done', has);
    }
    paint();

    go.addEventListener('click', function () {
      var v = inp.value.trim();
      if (!v) { msg.style.color = 'var(--bad)'; msg.textContent = w.bad; return; }
      A.setKey(v);
      msg.style.color = 'var(--mute)'; msg.textContent = w.chk;
      A.check().then(function (r) {
        if (r.ok) { paint(); return; }
        A.clearKey();
        msg.style.color = 'var(--bad)';
        msg.textContent = r.why === 'rate' ? w.rate
          : /Failed to fetch|NetworkError/i.test(r.why) ? w.net : w.bad;
      });
    });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go.click(); });
    off.addEventListener('click', function () { A.clearKey(); paint(); });

    var ph = host.querySelector('.ph');
    if (ph && ph.nextSibling) host.insertBefore(box, ph.nextSibling);
    else host.insertBefore(box, host.firstChild);
  }

  function wire() {
    sso();
    toggles();
    authLayout();
    contactTabs();
    gallery();
    adminOut();
    heroArt();
    adminLink();
    siteTab();
    applyContent();
    applyPhotos();
    aiKeyPanel();
  }
  window.ylaApplyContent = applyContent;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
  window.addEventListener('yla:render', wire);
  window.addEventListener('hashchange', function () { setTimeout(wire, 40); });
})();
