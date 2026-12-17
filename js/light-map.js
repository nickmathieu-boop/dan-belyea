/* The opening: a true-shaped Maine drawn in light on Canvas 2D.
   Towns ignite one by one over --duration-ignite, joined by arcs of light.
   The pointer tilts the map and pulls light; a tap sends a ripple; a hold sends one pulse that lights everything. */
(function () {
  var G = window.MaineGeo;
  var canvas = document.getElementById('lightmap');
  if (!G || !canvas || !canvas.getContext) return;
  var stage = canvas.parentNode;
  var ctx = canvas.getContext('2d');
  var sigEl = document.getElementById('signature');
  var replayBtn = document.getElementById('replay');
  var hint = document.querySelector('.map-hint');
  var heroCopy = document.querySelector('.hero__copy');
  var nameLight = document.querySelector('.hero__name .name-light');
  var LEAD = 1500; /* his name catches the light first, then sends it to the map */
  var css = getComputedStyle(document.documentElement);

  function tok(n) { return css.getPropertyValue(n).trim(); }
  function ms(n) { var v = tok(n); return v.slice(-2) === 'ms' ? parseFloat(v) : parseFloat(v) * 1000; }
  function hex(n) { var h = tok(n).replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; var v = parseInt(h, 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }
  function rgba(c, a) { a = a < 0 ? 0 : a > 1 ? 1 : a; return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')'; }
  function mix(a, b, t) { return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]; }
  function curve(n) {
    var p = tok(n).replace('cubic-bezier(', '').replace(')', '').split(',');
    var x1 = +p[0], y1 = +p[1], x2 = +p[2], y2 = +p[3];
    return function (t) {
      if (t <= 0) return 0; if (t >= 1) return 1;
      var lo = 0, hi = 1, m = t;
      for (var i = 0; i < 18; i++) { m = (lo + hi) / 2; var u = 1 - m; var x = 3 * u * u * m * x1 + 3 * u * m * m * x2 + m * m * m; if (x < t) lo = m; else hi = m; }
      var w = 1 - m; return 3 * w * w * m * y1 + 3 * w * m * m * y2 + m * m * m;
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  var C = { ground: hex('--color-ground'), surface: hex('--color-surface'), line: hex('--color-line'), ink: hex('--color-ink'), light: hex('--color-town-light'), tide: hex('--color-tide') };
  var IGNITE = ms('--duration-ignite') || 3200;
  var BASE = ms('--duration-base') || 360;
  var easeGlow = curve('--ease-glow');
  var easeStd = curve('--ease-standard');
  var NAMES = tok('--font-display');

  /* World: x east, y north, z up, in degree-sized units */
  var KX = Math.cos(45.25 * Math.PI / 180);
  var bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
  G.outline.forEach(function (p) { var x = p[0] * KX, y = p[1]; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; });
  var MX = (bx0 + bx1) / 2, MY = (by0 + by1) / 2;
  function W(p) { return [p[0] * KX - MX, p[1] - MY]; }
  var outline = G.outline.map(W);
  var islands = G.islands.map(function (s) { return s.map(W); });
  var peaks = G.peaks.map(function (pk) { var w = W(pk.p); return { x: w[0], y: w[1], a: pk.a, s: pk.s }; });
  function height(x, y) {
    var h = 0.02;
    for (var i = 0; i < peaks.length; i++) { var pk = peaks[i], dx = x - pk.x, dy = y - pk.y; h += pk.a * Math.exp(-(dx * dx + dy * dy) / (2 * pk.s * pk.s)); }
    h += 0.035 * smooth(-1.2, 1.6, y);
    h += 0.012 * Math.sin(x * 9.1 + y * 6.7) * Math.cos(y * 10.3 - x * 4.9);
    return Math.max(0.005, h);
  }
  function inside(poly, x, y) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if (((a[1] > y) !== (b[1] > y)) && (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0])) c = !c;
    }
    return c;
  }
  var seed = 11;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

  var terrain = [];
  var step = window.innerWidth < 700 ? 0.07 : 0.05;
  for (var gy = by0 - MY; gy <= by1 - MY; gy += step) {
    for (var gx = bx0 - MX; gx <= bx1 - MX; gx += step) {
      var tx = gx + (rnd() - 0.5) * step * 0.6, ty = gy + (rnd() - 0.5) * step * 0.6;
      if (inside(outline, tx, ty)) terrain.push({ x: tx, y: ty, z: height(tx, ty) });
    }
  }
  var sea = [];
  for (var sy = -3.2; sy <= 3.2; sy += 0.2) for (var sx = -3.6; sx <= 3.6; sx += 0.2) sea.push([sx, sy]);

  var towns = G.towns.map(function (t) { var w = W(t.p); return { name: t.n, x: w[0], y: w[1], z: height(w[0], w[1]) + 0.012, t0: 0, sx: 0, sy: 0, f: 1, v: 0 }; });
  var N = towns.length;

  /* Build order: light starts on the southwest coast at Kittery and runs north; each town joins the nearest town already lit */
  var sw = W([-70.73, 43.10]);
  var rank = towns.map(function (t, i) { var ux = t.x - sw[0], uy = t.y - sw[1]; return { i: i, d: ux * ux + uy * uy }; }).sort(function (r1, r2) { return r1.d - r2.d; });
  var parent = [], order = [];
  rank.forEach(function (r) {
    var idx = r.i, bp = -1, bd = Infinity;
    for (var a = 0; a < order.length; a++) { var A = towns[order[a]], ddx = A.x - towns[idx].x, ddy = A.y - towns[idx].y, d2 = ddx * ddx + ddy * ddy; if (d2 < bd) { bd = d2; bp = order[a]; } }
    parent[idx] = bp; order.push(idx);
  });

  var threads = [];
  function addThread(ia, ib, s, e) {
    var P = towns[ia], Q = towns[ib];
    var dx = Q.x - P.x, dy = Q.y - P.y, dist = Math.sqrt(dx * dx + dy * dy);
    var mz = Math.max(P.z, Q.z) + 0.05 + dist * 0.22;
    var pts = [];
    for (var i = 0; i <= 16; i++) {
      var t = i / 16, w = 1 - t;
      pts.push([w * w * P.x + 2 * w * t * ((P.x + Q.x) / 2) + t * t * Q.x, w * w * P.y + 2 * w * t * ((P.y + Q.y) / 2) + t * t * Q.y, w * w * P.z + 2 * w * t * mz + t * t * Q.z]);
    }
    threads.push({ pts: pts, s: s, e: e, o: rnd() });
  }
  var span = IGNITE * 0.8;
  order.forEach(function (idx, k) {
    towns[idx].t0 = easeGlow(k / (N - 1)) * span + 120;
    if (k > 0) addThread(parent[idx], idx, towns[idx].t0 - 300, towns[idx].t0);
  });
  var seen = {};
  for (var i0 = 0; i0 < N; i0++) {
    var nb = -1, nd = Infinity;
    for (var j0 = 0; j0 < N; j0++) {
      if (j0 === i0 || parent[i0] === j0 || parent[j0] === i0) continue;
      var ex = towns[i0].x - towns[j0].x, ey = towns[i0].y - towns[j0].y, e2 = ex * ex + ey * ey;
      if (e2 < nd) { nd = e2; nb = j0; }
    }
    var key = Math.min(i0, nb) + '-' + Math.max(i0, nb);
    if (nb > -1 && nd < 0.25 && !seen[key]) {
      seen[key] = true;
      var st = Math.max(towns[i0].t0, towns[nb].t0) + 100;
      addThread(i0, nb, st, st + 400);
    }
  }

  /* Glow sprite, drawn once */
  var sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  var sc = sprite.getContext('2d');
  var sg = sc.createRadialGradient(32, 32, 0, 32, 32, 32);
  sg.addColorStop(0, rgba(C.light, 1)); sg.addColorStop(0.18, rgba(C.light, 0.75)); sg.addColorStop(0.45, rgba(C.light, 0.18)); sg.addColorStop(1, rgba(C.light, 0));
  sc.fillStyle = sg; sc.fillRect(0, 0, 64, 64);

  var dpr = 1, vw = 0, vh = 0;
  var cam = { cx: 0, cy: 0, s: 1, yaw: -0.08, pitch: 1 }, camInit = false;
  var cosY = 1, sinY = 0, cosP = 1, sinP = 0, D = 7;
  var ptr = { x: 0, y: 0, nx: 0, ny: 0, on: false, touch: false, until: 0 };
  var ripples = [];
  var igniteAt = -1, done = false, pulseAt = -1e9, running = false, last = 0, sigIn = false, started = false;
  var tmp = [0, 0, 0];

  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    vw = canvas.clientWidth; vh = canvas.clientHeight;
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function proj(x, y, z, out) {
    var xr = x * cosY - y * sinY, yr = x * sinY + y * cosY;
    var up = -(yr * cosP + z * sinP);
    var depth = yr * sinP - z * cosP;
    var f = D / (D + depth);
    out[0] = cam.cx + xr * cam.s * f; out[1] = cam.cy + up * cam.s * f; out[2] = f;
    return out;
  }
  function polyPath(poly, z) {
    for (var i = 0; i < poly.length; i++) { proj(poly[i][0], poly[i][1], z, tmp); if (i) ctx.lineTo(tmp[0], tmp[1]); else ctx.moveTo(tmp[0], tmp[1]); }
    ctx.closePath();
  }
  /* The whole state always fits the room it is given: its drawn size is measured at the tilt it stands at (with room for
     its sway), then it is placed in the middle of that room. */
  var REST = -0.08;
  function fit(pitch, box) {
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, cp = Math.cos(pitch), sp = Math.sin(pitch);
    for (var w = -1; w <= 1; w++) {
      var c = Math.cos(REST + w * 0.09), s = Math.sin(REST + w * 0.09);
      for (var i = 0; i < outline.length; i++) for (var h = 0; h < 2; h++) {
        var z = h ? 0.08 : -0.11, xr = outline[i][0] * c - outline[i][1] * s, yr = outline[i][0] * s + outline[i][1] * c;
        var f = D / (D + yr * sp - z * cp), u = xr * f, v = -(yr * cp + z * sp) * f;
        if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v;
      }
    }
    var k = Math.min((box.r - box.l) / (x1 - x0), (box.b - box.t) / (y1 - y0));
    return { s: k, cx: (box.l + box.r) / 2 - k * (x0 + x1) / 2, cy: (box.t + box.b) / 2 - k * (y0 + y1) / 2 };
  }
  function landPath(z) { ctx.beginPath(); polyPath(outline, z); for (var i = 0; i < islands.length; i++) polyPath(islands[i], z); }

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    var dt = Math.min(64, last ? now - last : 16); last = now;

    var r = stage.getBoundingClientRect();
    var sp = clamp(-r.top / Math.max(1, stage.offsetHeight - vh), 0, 1);
    var sgw = smooth(0.2, 0.75, sp);
    var mob = vw < 861;
    var pOn = ptr.on || now < ptr.until;
    var pitch = lerp(0.56, 0.46, sgw), at;
    if (mob) {
      /* Under the opening words, then rising with them to the top of the screen, above the closing line */
      var under = heroCopy ? heroCopy.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top + 28 : vh * 0.5;
      var top = Math.max(76, under);
      at = fit(pitch, { l: 20, r: vw - 20, t: top, b: top + vh * 0.5 });
    } else {
      /* Beside the opening words on the right, then across to the left with the closing line beside it */
      var a = fit(pitch, { l: vw * 0.45, r: vw - 48, t: 88, b: vh - 48 }), b = fit(pitch, { l: 48, r: vw * 0.52, t: 88, b: vh - 48 });
      at = { s: lerp(a.s, b.s, sgw), cx: lerp(a.cx, b.cx, sgw), cy: lerp(a.cy, b.cy, sgw) };
    }
    var tcx = at.cx, tcy = at.cy, ts = at.s;
    var tp = pitch + (pOn ? ptr.ny * 0.06 : 0);
    var tyw = -0.08 + Math.sin(now * 0.00017) * 0.05 + (pOn ? ptr.nx * 0.12 : 0);
    var k = 1 - Math.exp(-dt / (BASE / 2.2));
    if (!camInit) { cam.cx = tcx; cam.cy = tcy; cam.s = ts; cam.pitch = tp; cam.yaw = tyw; camInit = true; }
    cam.cx += (tcx - cam.cx) * k; cam.cy += (tcy - cam.cy) * k; cam.s += (ts - cam.s) * k;
    cam.pitch += (tp - cam.pitch) * k; cam.yaw += (tyw - cam.yaw) * k;
    if (mob) cam.cy = tcy;
    cosY = Math.cos(cam.yaw); sinY = Math.sin(cam.yaw); cosP = Math.cos(cam.pitch); sinP = Math.sin(cam.pitch);

    var e = igniteAt < 0 ? 0 : now - igniteAt;
    if (igniteAt >= 0 && !done && e > IGNITE + 300) { done = true; check(); }
    var pulse = Math.exp(-(now - pulseAt) / 800);
    var i, T, dx, dy, dd;

    var lit = 0;
    for (i = 0; i < N; i++) { T = towns[i]; T.v = easeGlow(clamp((e - T.t0) / 520, 0, 1)); lit += T.v; }
    lit /= N;

    /* Night sea and its glow */
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = rgba(C.ground, 1); ctx.fillRect(0, 0, vw, vh);
    var bg = ctx.createRadialGradient(cam.cx, cam.cy, 0, cam.cx, cam.cy, cam.s * 3.2);
    bg.addColorStop(0, rgba(C.tide, 0.26)); bg.addColorStop(0.55, rgba(C.tide, 0.07)); bg.addColorStop(1, rgba(C.tide, 0));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, vw, vh);
    ctx.fillStyle = rgba(C.tide, 1);
    for (i = 0; i < sea.length; i++) {
      var s = sea[i];
      var z = -0.14 + 0.02 * Math.sin(s[0] * 2.6 + now * 0.0012) * Math.cos(s[1] * 2.1 + now * 0.0009);
      proj(s[0], s[1], z, tmp);
      if (tmp[0] < -10 || tmp[0] > vw + 10 || tmp[1] < -10 || tmp[1] > vh + 10) continue;
      ctx.globalAlpha = clamp(0.1 + (z + 0.14) * 5, 0.03, 0.3);
      var sz = 1.5 * tmp[2];
      ctx.fillRect(tmp[0] - sz / 2, tmp[1] - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;

    /* The land: a raised slab with depth */
    for (var L = 0; L < 5; L++) { landPath(-0.11 + L * 0.022); ctx.fillStyle = rgba(mix(C.ground, C.line, 0.25 + L * 0.15), 1); ctx.fill(); }
    landPath(0);
    var tg = ctx.createLinearGradient(0, cam.cy - cam.s * 2, 0, cam.cy + cam.s * 2);
    tg.addColorStop(0, rgba(C.surface, 1)); tg.addColorStop(1, rgba(mix(C.surface, C.tide, 0.35), 1));
    ctx.fillStyle = tg; ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = rgba(C.light, 0.05 + 0.08 * lit + 0.2 * pulse); ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = rgba(C.light, 0.28 + 0.5 * lit); ctx.lineWidth = 1.1; ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';

    /* Relief: mountains rise as points of light */
    ctx.fillStyle = rgba(C.light, 1);
    var R = 150;
    for (i = 0; i < terrain.length; i++) {
      var p = terrain[i];
      proj(p.x, p.y, p.z, tmp);
      var al = (0.06 + p.z * 1.6) * (0.35 + 0.65 * lit) + pulse * 0.3;
      if (pOn) { dx = tmp[0] - ptr.x; dy = tmp[1] - ptr.y; dd = dx * dx + dy * dy; if (dd < R * R) al += (1 - Math.sqrt(dd) / R) * 0.55; }
      ctx.globalAlpha = clamp(al, 0, 0.9);
      var ps = (0.9 + p.z * 5) * tmp[2];
      ctx.fillRect(tmp[0] - ps / 2, tmp[1] - ps / 2, ps, ps);
    }
    ctx.globalAlpha = 1;

    /* Paths of light between towns */
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (i = 0; i < threads.length; i++) {
      var th = threads[i];
      var pr = clamp((e - th.s) / (th.e - th.s), 0, 1);
      if (pr <= 0) continue;
      var pts = th.pts, n = pts.length - 1, upto = pr * n, m = Math.floor(upto);
      ctx.beginPath();
      for (var j = 0; j <= Math.min(m, n); j++) { proj(pts[j][0], pts[j][1], pts[j][2], tmp); if (j) ctx.lineTo(tmp[0], tmp[1]); else ctx.moveTo(tmp[0], tmp[1]); }
      var hx = tmp[0], hy = tmp[1];
      if (m < n) {
        var fr = upto - m, P0 = pts[m], P1 = pts[m + 1];
        proj(lerp(P0[0], P1[0], fr), lerp(P0[1], P1[1], fr), lerp(P0[2], P1[2], fr), tmp);
        ctx.lineTo(tmp[0], tmp[1]); hx = tmp[0]; hy = tmp[1];
      }
      ctx.strokeStyle = rgba(C.light, 0.1 + 0.1 * pulse); ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = rgba(C.light, 0.55 + 0.35 * pulse); ctx.lineWidth = 1.2; ctx.stroke();
      if (pr < 1) {
        ctx.drawImage(sprite, hx - 12, hy - 12, 24, 24);
      } else {
        var tt = ((now * 0.00022 + th.o) % 1) * n, ti = Math.floor(tt), tf = tt - ti;
        var Q0 = pts[ti], Q1 = pts[Math.min(n, ti + 1)];
        proj(lerp(Q0[0], Q1[0], tf), lerp(Q0[1], Q1[1], tf), lerp(Q0[2], Q1[2], tf), tmp);
        ctx.globalAlpha = 0.8; ctx.drawImage(sprite, tmp[0] - 6, tmp[1] - 6, 12, 12); ctx.globalAlpha = 1;
      }
    }

    /* The path from the light at the end of his name to the first town */
    if (nameLight && !mob) {
      var from = nameLight.getBoundingClientRect(), box = canvas.getBoundingClientRect(), first = towns[order[0]];
      var show = 1 - smooth(0.02, 0.28, sp), go = clamp((e + 650) / 900, 0, 1);
      if (show > 0 && go > 0) {
        var ax = from.left + from.width / 2 - box.left, ay = from.top + from.height / 2 - box.top;
        proj(first.x, first.y, first.z, tmp);
        var ex2 = tmp[0], ey2 = tmp[1], mx1 = Math.max(ax + 90, lerp(ax, ex2, 0.95)), my1 = ay - vh * 0.09, mx2 = ex2 - vw * 0.03, my2 = lerp(ay, ey2, 0.45);
        var at3 = function (t) { var u = 1 - t; return [u * u * u * ax + 3 * u * u * t * mx1 + 3 * u * t * t * mx2 + t * t * t * ex2, u * u * u * ay + 3 * u * u * t * my1 + 3 * u * t * t * my2 + t * t * t * ey2]; };
        ctx.globalAlpha = show;
        ctx.beginPath(); ctx.moveTo(ax, ay);
        var end = easeStd(go), q3 = [ax, ay];
        for (var st3 = 1; st3 <= 48; st3++) { q3 = at3(end * st3 / 48); ctx.lineTo(q3[0], q3[1]); }
        ctx.strokeStyle = rgba(C.light, 0.12); ctx.lineWidth = 7; ctx.stroke();
        ctx.strokeStyle = rgba(C.light, 0.75); ctx.lineWidth = 1.4; ctx.stroke();
        if (go < 1) ctx.drawImage(sprite, q3[0] - 22, q3[1] - 22, 44, 44);
        else for (var g3 = 0; g3 < 2; g3++) { var pt3 = at3((now * 0.00028 + g3 * 0.5) % 1); ctx.drawImage(sprite, pt3[0] - 9, pt3[1] - 9, 18, 18); }
        ctx.globalAlpha = 1;
      }
    }

    /* Towns */
    var near = [];
    for (i = 0; i < N; i++) {
      T = towns[i];
      proj(T.x, T.y, T.z, tmp); T.sx = tmp[0]; T.sy = tmp[1]; T.f = tmp[2];
      var v = T.v * (0.9 + 0.1 * Math.sin(now * 0.004 + i * 1.7)) + pulse * 0.8;
      for (var q = 0; q < ripples.length; q++) {
        var rp = ripples[q], re = (now - rp.t) / rp.d;
        if (re >= 1) continue;
        var rad = rp.r * easeStd(re);
        dx = T.sx - rp.x; dy = (T.sy - rp.y) / 0.55; dd = Math.sqrt(dx * dx + dy * dy);
        v += Math.exp(-Math.pow((dd - rad) / 40, 2)) * (1 - re) * 0.9;
      }
      if (pOn) { dx = T.sx - ptr.x; dy = T.sy - ptr.y; dd = Math.sqrt(dx * dx + dy * dy); if (dd < 180) { v += (1 - dd / 180) * 0.6 * Math.max(T.v, 0.35); near.push({ t: T, d: dd }); } }
      if (v < 0.03) {
        ctx.globalAlpha = 0.7; ctx.fillStyle = rgba(C.tide, 1);
        ctx.beginPath(); ctx.arc(T.sx, T.sy, 1.6 * T.f, 0, 6.283); ctx.fill();
        continue;
      }
      var gs = (12 + 30 * Math.min(v, 1.6)) * T.f;
      ctx.globalAlpha = clamp(v, 0, 1);
      ctx.drawImage(sprite, T.sx - gs / 2, T.sy - gs / 2, gs, gs);
      ctx.fillStyle = rgba(C.ink, 1);
      ctx.beginPath(); ctx.arc(T.sx, T.sy, 1.3 * T.f + Math.min(v, 1.5) * 0.6, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    near.sort(function (m1, m2) { return m1.d - m2.d; });

    /* The pointer pulls light toward it */
    if (pOn) {
      ctx.globalAlpha = 0.22; ctx.drawImage(sprite, ptr.x - 110, ptr.y - 110, 220, 220); ctx.globalAlpha = 1;
      for (i = 0; i < Math.min(3, near.length); i++) {
        var nt = near[i].t;
        ctx.beginPath(); ctx.moveTo(nt.sx, nt.sy);
        ctx.quadraticCurveTo((nt.sx + ptr.x) / 2, Math.min(nt.sy, ptr.y) - 50, ptr.x, ptr.y);
        ctx.strokeStyle = rgba(C.light, 0.5 * (1 - near[i].d / 180)); ctx.lineWidth = 1; ctx.stroke();
      }
    }
    for (i = ripples.length - 1; i >= 0; i--) {
      var rr = ripples[i], rk = (now - rr.t) / rr.d;
      if (rk >= 1) { ripples.splice(i, 1); continue; }
      var rd = rr.r * easeStd(rk);
      ctx.strokeStyle = rgba(C.light, (1 - rk) * 0.7); ctx.lineWidth = rr.big ? 2 : 1.2;
      ctx.beginPath(); ctx.ellipse(rr.x, rr.y, rd, rd * 0.55, 0, 0, 6.283); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';

    var fade = ctx.createLinearGradient(0, vh * 0.82, 0, vh);
    fade.addColorStop(0, rgba(C.ground, 0)); fade.addColorStop(1, rgba(C.ground, 0.9));
    ctx.fillStyle = fade; ctx.fillRect(0, vh * 0.82, vw, vh * 0.18);

    /* The name of the town pointed at (or tapped): a solid label clear of the pointer, always whole on the screen */
    var asked = ptr.touch ? now < ptr.until : ptr.on;
    if (asked && near.length && near[0].d < (ptr.touch ? 80 : 60)) nameOf(near[0].t, mob, sgw);
  }
  function nameOf(t, mob, sgw) {
    var words = t.name.toUpperCase(), px = mob ? 26 : 30, h = px + 22;
    ctx.font = '400 ' + px + 'px ' + NAMES; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    var w = ctx.measureText(words).width + 36;
    /* Beside the words of the page, never under them */
    var l = !mob && sgw < 0.5 ? vw * 0.43 : 14, r = !mob && sgw >= 0.5 ? vw * 0.565 : vw - 14;
    var x = clamp(t.sx - w / 2, l, Math.max(l, r - w));
    var gap = ptr.touch ? 64 : 34, y = Math.min(t.sy, ptr.y) - gap - h, under = y < 84;
    if (under) y = Math.max(t.sy, ptr.y) + gap;
    ctx.strokeStyle = rgba(C.light, 1); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(t.sx, t.sy, 11, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(t.sx, under ? t.sy + 11 : t.sy - 11); ctx.lineTo(clamp(t.sx, x + 10, x + w - 10), under ? y : y + h); ctx.stroke();
    ctx.fillStyle = rgba(C.light, 1);
    ctx.shadowColor = rgba(C.ground, 0.9); ctx.shadowBlur = 26;
    ctx.fillRect(x, y, w, h);
    ctx.shadowBlur = 0;
    ctx.fillStyle = rgba(C.ground, 1);
    ctx.fillText(words, x + 18, y + h / 2 + 2);
    ctx.textBaseline = 'alphabetic';
  }

  function ignite(lead) { igniteAt = performance.now() + (lead === true ? LEAD : 0); done = false; }
  function check() { if (done && sigIn) say(); }
  function say() { if (sigEl) sigEl.classList.add('is-done'); }
  function firePulse(x, y) {
    var now = performance.now();
    pulseAt = now; ptr.until = now + 1600;
    ripples.push({ x: x, y: y, t: now, d: 1700, r: Math.max(vw, vh) * 0.9, big: true });
    if (igniteAt < 0 || now - igniteAt < IGNITE) igniteAt = now - IGNITE - 200;
  }
  function setPtr(e) {
    var r = canvas.getBoundingClientRect();
    ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top;
    ptr.nx = ptr.x / r.width * 2 - 1; ptr.ny = ptr.y / r.height * 2 - 1;
  }

  var holdT = 0, downX = 0, downY = 0, held = false;
  function cancelHold() { if (holdT) { clearTimeout(holdT); holdT = 0; } }
  stage.addEventListener('pointermove', function (e) {
    ptr.touch = e.pointerType !== 'mouse';
    setPtr(e);
    if (!ptr.touch) ptr.on = true;
    if (holdT && Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY) > 14) cancelHold();
  });
  stage.addEventListener('pointerleave', function () { ptr.on = false; });
  stage.addEventListener('pointerdown', function (e) {
    if (e.target.closest('a, button')) return;
    ptr.touch = e.pointerType !== 'mouse';
    setPtr(e); downX = e.clientX; downY = e.clientY; held = false;
    holdT = setTimeout(function () { holdT = 0; held = true; firePulse(ptr.x, ptr.y); }, 550);
  });
  stage.addEventListener('pointerup', function (e) {
    if (!holdT) return;
    cancelHold(); setPtr(e);
    var now = performance.now();
    ptr.until = now + (ptr.touch ? 2800 : 1600);
    ripples.push({ x: ptr.x, y: ptr.y, t: now, d: 1000, r: 150, big: false });
  });
  stage.addEventListener('pointercancel', cancelHold);
  stage.addEventListener('contextmenu', function (e) { if (held && !e.target.closest('a')) e.preventDefault(); });
  if (replayBtn) replayBtn.addEventListener('click', function () { ignite(); });
  if (hint && window.matchMedia('(hover: none)').matches) hint.textContent = hint.getAttribute('data-hint-touch');

  window.addEventListener('resize', size);
  size();
  function start() { if (running) return; running = true; last = 0; requestAnimationFrame(frame); }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) {
      if (en[0].isIntersecting) { if (!started) { started = true; ignite(true); } start(); } else { running = false; }
    }).observe(stage);
    if (sigEl) new IntersectionObserver(function (en) { var was = sigIn; sigIn = en[0].isIntersecting; if (sigIn && !was && started) { if (done) ignite(); setTimeout(say, 500); } check(); }, { threshold: 0.3 }).observe(sigEl);
  } else {
    started = true; sigIn = true; ignite(); start();
  }
})();
