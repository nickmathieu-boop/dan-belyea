/* Poster words that slam in, the lamp beam across the posters, the quote that replays on click,
   and the podcast signal. */
(function () {
  function splitWords(el) {
    var i = 0;
    Array.prototype.slice.call(el.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        var parts = node.nodeValue.split(' ');
        var frag = document.createDocumentFragment();
        parts.forEach(function (p, j) {
          if (p) { var s = document.createElement('span'); s.className = 'w'; s.textContent = p; s.style.setProperty('--i', i++); frag.appendChild(s); }
          if (j < parts.length - 1) frag.appendChild(document.createTextNode(' '));
        });
        el.replaceChild(frag, node);
      } else if (node.nodeType === 1) {
        node.classList.add('w'); node.style.setProperty('--i', i++);
      }
    });
  }
  document.querySelectorAll('[data-slam-words], [data-quote]').forEach(splitWords);

  var watched = document.querySelectorAll('[data-slam-words], [data-reveal], .poster, .portrait, .duty, .steps');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { threshold: 0.25 });
    watched.forEach(function (el) { io.observe(el); });
  } else {
    watched.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* The quote: arrives word by word, and a click plays it again */
  var quote = document.querySelector('[data-quote]');
  var frame = document.querySelector('.quote__frame');
  function replayQuote() {
    quote.classList.add('is-reset');
    quote.classList.remove('is-in');
    void quote.offsetWidth;
    quote.classList.remove('is-reset');
    void quote.offsetWidth;
    quote.classList.add('is-in');
  }
  if (quote && frame) {
    if ('IntersectionObserver' in window) {
      var qo = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { quote.classList.add('is-in'); qo.disconnect(); } }, { threshold: 0.5 });
      qo.observe(quote);
    } else { quote.classList.add('is-in'); }
    frame.addEventListener('click', replayQuote);
    frame.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); replayQuote(); } });
  }

  /* The lamp beam rakes across each poster as it scrolls past */
  var posters = document.querySelectorAll('.poster');
  var ticking = false;
  function rake() {
    ticking = false;
    var vh = window.innerHeight;
    posters.forEach(function (p) {
      var r = p.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var t = (vh - r.top) / (vh + r.height);
      p.style.setProperty('--rake', (t * 180 - 90).toFixed(1) + '%');
    });
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(rake); } }, { passive: true });
  rake();

  /* Maine Ideas: a voice line of light and rings that answer a press */
  var pod = document.getElementById('podcast');
  if (pod) {
    var wave = pod.querySelector('.wave');
    for (var b = 0; b < 56; b++) {
      var bar = document.createElement('span');
      if (Math.abs(b - 27.5) < 5) bar.className = 'gap';
      var h = 18 + Math.abs(Math.sin(b * 1.7) * Math.cos(b * 0.6)) * 82;
      bar.style.setProperty('--h', h.toFixed(0) + '%');
      bar.style.setProperty('--d', (-((b * 0.137) % 1.2)).toFixed(2) + 's');
      wave.appendChild(bar);
    }
    var listen = pod.querySelector('.btn--hot');
    ['mouseenter', 'focus'].forEach(function (ev) { listen.addEventListener(ev, function () { pod.classList.add('is-live'); }); });
    ['mouseleave', 'blur'].forEach(function (ev) { listen.addEventListener(ev, function () { pod.classList.remove('is-live'); }); });
    var core = pod.querySelector('.signal__core');
    var sig = pod.querySelector('.podcast__signal');
    core.addEventListener('click', function () {
      for (var k = 0; k < 3; k++) {
        (function (k) {
          setTimeout(function () {
            var r = document.createElement('span');
            r.className = 'ring ring--burst';
            r.setAttribute('aria-hidden', 'true');
            sig.insertBefore(r, core);
            r.addEventListener('animationend', function () { r.remove(); });
          }, k * 140);
        })(k);
      }
    });
  }
})();
