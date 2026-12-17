/* Contact: threads of light converge on one bright point, and the copy and share buttons work. */
(function () {
  var reach = document.getElementById('reach');
  var canvas = document.getElementById('converge');
  var status = document.getElementById('status');
  if (!reach || !status) return;

  var timer = 0;
  function say(msg) {
    status.textContent = msg;
    status.classList.add('is-shown');
    clearTimeout(timer);
    timer = setTimeout(function () { status.classList.remove('is-shown'); }, 2600);
  }
  function flash(btn) { btn.classList.add('is-done'); setTimeout(function () { btn.classList.remove('is-done'); }, 1200); }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  function copy(text, done, fail) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, function () { if (fallbackCopy(text)) done(); else fail(); });
    } else if (fallbackCopy(text)) { done(); } else { fail(); }
  }
  function selectText(el) { var r = document.createRange(); r.selectNodeContents(el); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }

  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var el = document.querySelector(btn.getAttribute('data-copy'));
      copy(el.textContent.trim(), function () { flash(btn); say(status.getAttribute('data-copied')); pulse(); }, function () { selectText(el); say(status.getAttribute('data-failed')); });
    });
  });
  var share = document.getElementById('share');
  if (share) share.addEventListener('click', function () {
    var url = location.href.split('#')[0];
    if (navigator.share) {
      navigator.share({ title: document.title, url: url }).catch(function () {});
    } else {
      copy(url, function () { flash(share); say(status.getAttribute('data-link')); pulse(); }, function () { say(status.getAttribute('data-failed')); });
    }
  });

  /* Converging threads */
  if (!canvas || !canvas.getContext) { var pulse = function () {}; return; }
  var ctx = canvas.getContext('2d');
  var css = getComputedStyle(document.documentElement);
  function hex(n) { var h = css.getPropertyValue(n).trim().replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; var v = parseInt(h, 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }
  function rgba(c, a) { a = a < 0 ? 0 : a > 1 ? 1 : a; return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')'; }
  var C = { light: hex('--color-town-light'), tide: hex('--color-tide'), accent: hex('--color-signature-accent') };
  var paths = [], W = 0, H = 0, tx = 0, ty = 0, running = false, boost = 0, arrived = 0, rt = 0;
  var seed = 5;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

  function target() {
    var pt = reach.querySelector('.node--final');
    var rr = reach.getBoundingClientRect(), r = pt.getBoundingClientRect();
    tx = r.left - rr.left + r.width / 2; ty = r.top - rr.top + r.height / 2;
  }
  function build() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    W = reach.clientWidth; H = reach.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    target();
    paths = []; seed = 5;
    var n = W < 700 ? 18 : 30, R = Math.max(W, H) * 0.75;
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2 + 0.3;
      var sx = tx + Math.cos(a) * R, sy = ty + Math.sin(a) * R;
      paths.push({ sx: sx, sy: sy, cx: (sx + tx) / 2 + Math.cos(a + 1.4) * R * 0.25, cy: (sy + ty) / 2 + Math.sin(a + 1.4) * R * 0.25, o: rnd(), v: 0.00012 + rnd() * 0.00012 });
    }
  }
  function at(p, t) { var u = 1 - t; return [u * u * p.sx + 2 * u * t * p.cx + t * t * tx, u * u * p.sy + 2 * u * t * p.cy + t * t * ty]; }
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    ctx.clearRect(0, 0, W, H);
    boost *= 0.96;
    arrived += ((reach.classList.contains('is-arrived') ? 1 : 0) - arrived) * 0.03;
    var glow = 0.25 + 0.5 * arrived + boost;
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < paths.length; i++) {
      var p = paths[i];
      ctx.beginPath(); ctx.moveTo(p.sx, p.sy); ctx.quadraticCurveTo(p.cx, p.cy, tx, ty);
      ctx.strokeStyle = rgba(C.tide, 0.3 + 0.2 * arrived); ctx.lineWidth = 1; ctx.stroke();
      var t = (now * p.v + p.o) % 1, e = t * t;
      for (var k = 0; k < 6; k++) {
        var pt = at(p, Math.max(0, e - k * 0.012));
        ctx.fillStyle = rgba(C.light, (1 - k / 6) * glow);
        ctx.beginPath(); ctx.arc(pt[0], pt[1], Math.max(0.6, 2.2 - k * 0.3), 0, 6.283); ctx.fill();
      }
    }
    var rad = 160 + 80 * boost;
    var g = ctx.createRadialGradient(tx, ty, 0, tx, ty, rad);
    g.addColorStop(0, rgba(C.accent, 0.35 + 0.3 * boost));
    g.addColorStop(0.3, rgba(C.light, 0.12 + 0.1 * arrived));
    g.addColorStop(1, rgba(C.light, 0));
    ctx.fillStyle = g; ctx.fillRect(tx - rad, ty - rad, rad * 2, rad * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  function pulse() { boost = 1; }
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(build, 150); });
  window.addEventListener('load', build);
  build();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) {
      if (en[0].isIntersecting) { if (!running) { running = true; build(); requestAnimationFrame(frame); } } else { running = false; }
    }).observe(reach);
  } else { running = true; requestAnimationFrame(frame); }
})();
