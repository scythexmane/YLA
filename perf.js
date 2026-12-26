/* YLA PROJECT — quality tier.
   full   : everything
   lite   : native scroll, 30 fps 3D at 1x, calmer decoration
   static : a still picture instead of 3D (very weak devices, data saver, no GPU)
   Override for testing with ?q=full|lite|static */
(function () {
  var root = document.documentElement, n = navigator, tier = 'full';
  var mem = n.deviceMemory || 8, cores = n.hardwareConcurrency || 8, save = n.connection && n.connection.saveData;
  if (mem <= 4 || cores <= 4) tier = 'lite';
  if (save || mem <= 2 || cores <= 2) tier = 'static';
  try {
    var gl = document.createElement('canvas').getContext('webgl', { failIfMajorPerformanceCaveat: true });
    if (!gl) tier = 'static';
    else { var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); }
  } catch (e) { tier = 'static'; }
  var forced = /[?&]q=(full|lite|static|auto)/.exec(location.search), auto = !forced || forced[1] === 'auto';
  if (forced) tier = forced[1] === 'auto' ? 'full' : forced[1];

  function apply(t) {
    tier = window.YLA_TIER = t;
    root.classList.toggle('lite', t !== 'full');
    root.classList.toggle('static', t === 'static');
  }
  apply(tier);

  /* a device that looks fast on paper but drops frames is stepped down: full → lite → static */
  function watch() {
    if (tier === 'static') return;
    var t0 = 0, frames = 0;
    requestAnimationFrame(function step(now) {
      if (document.hidden) return void setTimeout(watch, 3000);
      if (!t0) t0 = now; else frames++;
      if (now - t0 < 2500) return void requestAnimationFrame(step);
      var fps = frames * 1000 / (now - t0);
      if (fps < (tier === 'full' ? 40 : 22)) {
        apply(tier === 'full' ? 'lite' : 'static');
        window.dispatchEvent(new Event('yla:' + tier));
        if (tier === 'static') window.dispatchEvent(new Event('yla:lite'));
        setTimeout(watch, 2000);
      }
    });
  }
  if (auto) window.addEventListener('load', function () { setTimeout(watch, 2500); });
})();
