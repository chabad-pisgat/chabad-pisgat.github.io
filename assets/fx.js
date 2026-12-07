/* אפקטים: כניסה בגלילה, ספירה של המספרים, חשיפת טקסט אות־אות בגלילה. בלי JS / בהפחתת תנועה – הכול מוצג רגיל. */
(function () {
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('a11y-still');
  if (still || !('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('js');
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); if (e.target.querySelector) e.target.querySelectorAll('[data-count]').forEach(count); if (e.target.hasAttribute && e.target.hasAttribute('data-count')) count(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.rv').forEach(function (el) { io.observe(el); });

  // ספירה: כל קבוצת ספרות עולה מ־0 לערך הסופי (9:15 → 0:00 ... 9:15)
  function count(el) {
    if (el.dataset.done) return; el.dataset.done = 1;
    var txt = el.textContent, parts = txt.split(/(\d+)/), t0 = performance.now(), dur = 1400;
    (function step(t) {
      var k = Math.min(1, (t - t0) / dur); k = 1 - Math.pow(1 - k, 3);
      el.textContent = parts.map(function (p) { return /^\d+$/.test(p) ? String(Math.round(+p * k)).padStart(p.length > 1 && p[0] === '0' ? p.length : (p.length === 2 && txt.indexOf(':' + p) > -1 ? 2 : 1), '0') : p; }).join('');
      if (k < 1) requestAnimationFrame(step); else el.textContent = txt;
    })(t0);
  }

  // חשיפת טקסט: עוטפים אותיות ב־span (המילים נשארות שלמות), וצובעים לפי מיקום הגלילה
  var chars = [];
  document.querySelectorAll('.reveal').forEach(function (p) {
    var words = p.textContent.trim().split(/\s+/);
    p.textContent = '';
    words.forEach(function (w, i) {
      var wd = document.createElement('span'); wd.className = 'wd';
      Array.from(w).forEach(function (ch) { var c = document.createElement('span'); c.className = 'c'; c.textContent = ch; wd.appendChild(c); chars.push(c); });
      p.appendChild(wd); if (i < words.length - 1) p.appendChild(document.createTextNode(' '));
    });
  });
  if (!chars.length) return;
  var box = document.querySelector('.ab-text');
  function paint() {
    var r = box.getBoundingClientRect(), vh = innerHeight;
    var prog = (vh * 0.85 - r.top) / (r.height + vh * 0.25);
    var n = Math.round(Math.max(0, Math.min(1, prog)) * chars.length);
    for (var i = 0; i < chars.length; i++) chars[i].classList.toggle('on', i < n);
  }
  addEventListener('scroll', function () { requestAnimationFrame(paint); }, { passive: true });
  addEventListener('resize', paint); paint();
})();
