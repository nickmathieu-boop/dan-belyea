/* Results: a Maine made of 100 dots, each standing for 1,000 Mainers.
   As each figure scrolls to the middle of the screen, the dots light from the coast northward. */
(function () {
  var G = window.MaineGeo;
  var svg = document.getElementById('climbmap');
  var section = document.getElementById('numbers');
  if (!G || !svg || !section) return;
  var NS = 'http://www.w3.org/2000/svg', VW = 300, VH = 420, PAD = 12;
  var kx = Math.cos(45.25 * Math.PI / 180);
  var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  G.outline.forEach(function (p) { var x = p[0] * kx; if (x < x0) x0 = x; if (x > x1) x1 = x; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; });
  var k = Math.min((VW - 2 * PAD) / (x1 - x0), (VH - 2 * PAD) / (y1 - y0));
  var ox = (VW - (x1 - x0) * k) / 2, oy = (VH - (y1 - y0) * k) / 2;
  function P(p) { return [ox + (p[0] * kx - x0) * k, oy + (y1 - p[1]) * k]; }
  function d(poly) { return poly.map(function (p, i) { var q = P(p); return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' ') + ' Z'; }

  var shape = document.createElementNS(NS, 'path');
  shape.setAttribute('class', 'climb__outline');
  shape.setAttribute('d', [G.outline].concat(G.islands).map(d).join(' '));
  svg.appendChild(shape);

  var poly = G.outline.map(P);
  function inside(x, y) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if (((a[1] > y) !== (b[1] > y)) && (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0])) c = !c;
    }
    return c;
  }
  function grid(s) {
    var pts = [], row = 0;
    for (var y = PAD; y < VH; y += s * 0.866, row++) {
      for (var x = PAD + (row % 2 ? s / 2 : 0); x < VW; x += s) { if (inside(x, y)) pts.push([x, y]); }
    }
    return pts;
  }
  var lo = 4, hi = 60, best = grid(4), bs = 4;
  for (var it = 0; it < 28; it++) { var m = (lo + hi) / 2, g = grid(m); if (g.length >= 100) { best = g; bs = m; lo = m; } else { hi = m; } }
  best.sort(function (a, b) { return (b[1] - a[1]) || (a[0] - b[0]); });
  var pick = [], stepN = best.length / 100;
  for (var i = 0; i < 100; i++) pick.push(best[Math.floor(i * stepN)]);
  var dots = pick.map(function (p) {
    var c = document.createElementNS(NS, 'circle');
    c.setAttribute('class', 'dot');
    c.setAttribute('cx', p[0].toFixed(1)); c.setAttribute('cy', p[1].toFixed(1));
    c.setAttribute('r', (bs * 0.3).toFixed(2));
    svg.appendChild(c);
    return c;
  });

  var steps = Array.prototype.slice.call(section.querySelectorAll('.step'));
  var year = document.getElementById('climbyear');
  var current = null;
  function setStep(el) {
    if (!el || el === current) return;
    current = el;
    var lit = +el.getAttribute('data-lit'), goal = +el.getAttribute('data-goal'), charge = el.hasAttribute('data-charge');
    dots.forEach(function (c, i) {
      c.classList.toggle('is-lit', i < lit);
      c.classList.toggle('is-goal', i >= lit && i < goal);
      c.classList.toggle('is-charge', charge && i >= lit);
      c.style.transitionDelay = (Math.abs(i - lit) * 14) + 'ms';
      c.style.setProperty('--d', ((i - lit) * 0.02).toFixed(2) + 's');
    });
    section.classList.toggle('is-full', el.getAttribute('data-step') === '4');
    steps.forEach(function (s) { s.classList.toggle('is-active', s === el); }); el.classList.add('was-active');
    if (year && year.textContent !== el.getAttribute('data-when')) {
      year.textContent = el.getAttribute('data-when');
      year.classList.remove('is-pop'); void year.offsetWidth; year.classList.add('is-pop');
    }
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setStep(en.target); });
    }, { rootMargin: '-50% 0px -49% 0px' });
    steps.forEach(function (s) { io.observe(s); });
  }
  setStep(steps[0]);
})();
