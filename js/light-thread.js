/* One path of light runs down the page from the posters to the bright point in Contact.
   It draws itself as you scroll and lights each part's point as it passes. */
(function () {
  var wrap = document.getElementById('litpath');
  if (!wrap) return;
  var svg = wrap.querySelector('.litpath__svg');
  var ghost = svg.querySelector('.litpath__ghost');
  var glow = svg.querySelector('.litpath__glow');
  var line = svg.querySelector('.litpath__line');
  var spark = svg.querySelector('.litpath__spark');
  var reach = document.getElementById('reach');
  var nodes = [], table = [], len = 0, ticking = false, timer = 0;

  function lengthAt(y) {
    if (!table.length || y <= table[0][0]) return 0;
    for (var i = 1; i < table.length; i++) {
      if (table[i][0] >= y) { var a = table[i - 1], b = table[i]; var t = (y - a[0]) / ((b[0] - a[0]) || 1); return a[1] + (b[1] - a[1]) * t; }
    }
    return len;
  }
  function build() {
    var wr = wrap.getBoundingClientRect();
    var W = wrap.clientWidth, H = wrap.offsetHeight;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    nodes = Array.prototype.map.call(wrap.querySelectorAll('[data-node]'), function (el) {
      var r = el.getBoundingClientRect();
      return { el: el, x: r.left - wr.left + r.width / 2, y: r.top - wr.top + r.height / 2, at: 0 };
    }).sort(function (a, b) { return a.y - b.y; });
    if (!nodes.length) return;
    var px = nodes[0].x, py = 0;
    var d = 'M ' + px.toFixed(1) + ' 0';
    nodes.forEach(function (n) {
      var dy = n.y - py;
      d += ' C ' + px.toFixed(1) + ' ' + (py + dy * 0.55).toFixed(1) + ' ' + n.x.toFixed(1) + ' ' + (n.y - dy * 0.55).toFixed(1) + ' ' + n.x.toFixed(1) + ' ' + n.y.toFixed(1);
      px = n.x; py = n.y;
    });
    [ghost, glow, line].forEach(function (p) { p.setAttribute('d', d); });
    len = line.getTotalLength();
    table = [];
    var steps = Math.max(40, Math.ceil(len / 10));
    for (var i = 0; i <= steps; i++) { var l = len * i / steps; var pt = line.getPointAtLength(l); table.push([pt.y, l]); }
    nodes.forEach(function (n) { n.at = lengthAt(n.y); });
    line.style.strokeDasharray = len + ' ' + len;
    glow.style.strokeDasharray = len + ' ' + len;
    update();
  }
  function update() {
    ticking = false;
    if (!len) return;
    var wr = wrap.getBoundingClientRect();
    var atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
    var L = atEnd ? len : Math.max(0, Math.min(len, lengthAt(window.innerHeight * 0.62 - wr.top)));
    var off = (len - L).toFixed(1);
    line.style.strokeDashoffset = off;
    glow.style.strokeDashoffset = off;
    if (L > 1 && L < len) {
      var p = line.getPointAtLength(L);
      spark.setAttribute('cx', p.x.toFixed(1)); spark.setAttribute('cy', p.y.toFixed(1));
      spark.style.opacity = 1;
    } else { spark.style.opacity = 0; }
    nodes.forEach(function (n, i) {
      var on = L >= n.at - 2;
      n.el.classList.toggle('is-lit', on);
      if (on && i === nodes.length - 1 && reach) reach.classList.add('is-arrived');
    });
  }
  function later() { clearTimeout(timer); timer = setTimeout(build, 150); }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener('resize', later);
  window.addEventListener('load', build);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  if ('ResizeObserver' in window) new ResizeObserver(later).observe(wrap);
  build();
})();
