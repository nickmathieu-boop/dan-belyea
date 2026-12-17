/* Dan's photo frame: loads the photo named in data-src and lets the map's light fall across it.
   The light follows the pointer and drifts on its own when left alone. */
(function () {
  var fig = document.getElementById('portrait');
  var about = document.getElementById('about');
  if (!fig || !about) return;

  var src = fig.getAttribute('data-src');
  if (src) {
    var img = new Image();
    img.alt = fig.getAttribute('data-alt') || '';
    img.onload = function () { fig.insertBefore(img, fig.firstChild); fig.classList.add('has-photo'); };
    img.src = src;
  }

  var tx = 62, ty = 30, x = 62, y = 30, active = false, lastMove = 0, running = false;
  function aim(e) {
    var r = fig.getBoundingClientRect();
    tx = Math.max(-10, Math.min(110, (e.clientX - r.left) / r.width * 100));
    ty = Math.max(-10, Math.min(110, (e.clientY - r.top) / r.height * 100));
    active = true; lastMove = performance.now();
  }
  about.addEventListener('pointermove', aim);
  about.addEventListener('pointerdown', aim);
  about.addEventListener('pointerleave', function () { active = false; });

  function tick(now) {
    if (!running) return;
    if (!active || now - lastMove > 2500) { tx = 58 + 22 * Math.sin(now / 2600); ty = 30 + 14 * Math.cos(now / 3400); }
    x += (tx - x) * 0.08; y += (ty - y) * 0.08;
    fig.style.setProperty('--lx', x.toFixed(1) + '%');
    fig.style.setProperty('--ly', y.toFixed(1) + '%');
    requestAnimationFrame(tick);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) {
      if (en[0].isIntersecting) { if (!running) { running = true; requestAnimationFrame(tick); } } else { running = false; }
    }).observe(about);
  } else { running = true; requestAnimationFrame(tick); }
})();
