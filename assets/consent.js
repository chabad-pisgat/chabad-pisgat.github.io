/* ניהול הסכמה (Consent Manager) – בלי ספריות ובלי עוגיות.
   - כלי לא־הכרחי (כרגע רק GoatCounter, אם הוגדר) לא נטען עד הסכמה אקטיבית (opt-in).
   - הבחירה נשמרת ב-localStorage עם חותמת זמן וגרסת המדיניות; שינוי גרסה = שואלים מחדש.
   - אין באנר כשאין מה לחסום. חלון ההגדרות פתוח תמיד מהקישור בפוטר.
   - לא כותבים כלום ל-console. */
(function () {
  var KEY = 'privacy-consent';
  var cfg = document.getElementById('privacy-cfg');
  if (!cfg) return;
  var version = cfg.getAttribute('data-version') || '1';
  var gcUrl = cfg.getAttribute('data-gc');
  var banner = document.getElementById('pv-banner');
  var settings = document.getElementById('pv-settings');
  var box = document.getElementById('pv-analytics');
  var status = document.getElementById('pv-status');
  var opener = null, gcLoaded = false;

  function read() {
    try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); return c && c.v === version ? c : null; } catch (e) { return null; }
  }
  function write(analytics) {
    var c = { v: version, t: new Date().toISOString(), analytics: !!analytics };
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
    return c;
  }
  function loadGc() {
    if (!gcUrl || gcLoaded) return;
    gcLoaded = true;
    var sc = document.createElement('script');
    /* גרסה קבועה + SRI: אם הקובץ בשרת של GoatCounter ישתנה, הדפדפן יסרב להריץ אותו */
    sc.async = true; sc.src = 'https://gc.zgo.at/count.v4.js';
    sc.integrity = 'sha384-nRw6qfbWyJha9LhsOtSb2YJDyZdKvvCFh0fJYlkquSFjUxp9FVNugbfy8q1jdxI+';
    sc.crossOrigin = 'anonymous';
    sc.setAttribute('data-goatcounter', gcUrl);
    document.body.appendChild(sc);
  }
  function canModal(d) { return d && typeof d.showModal === 'function'; }
  function focusables(d) {
    return Array.prototype.filter.call(d.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])'),
      function (el) { return !el.disabled && el.offsetParent !== null; });
  }
  function trap(d) {
    d.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = focusables(d); if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }
  function close(d) { if (d && d.open) d.close(); }
  function say(t) { if (status) { status.textContent = ''; setTimeout(function () { status.textContent = t; }, 50); } }

  function openSettings(from) {
    if (!canModal(settings)) return false;
    opener = from || document.activeElement;
    close(banner);
    var c = read();
    if (box) box.checked = !!(c && c.analytics);
    if (status) status.textContent = '';
    settings.showModal();
    var f = focusables(settings); if (f.length) f[0].focus();
    return true;
  }
  function decide(analytics) {
    write(analytics);
    if (analytics) loadGc();
    close(banner);
    if (settings.open) { say(analytics ? 'הבחירה נשמרה: סטטיסטיקה פעילה.' : 'הבחירה נשמרה: סטטיסטיקה כבויה.'); }
  }

  [banner, settings].forEach(function (d) { if (d) trap(d); });
  if (settings) settings.addEventListener('close', function () {
    if (opener && document.contains(opener) && typeof opener.focus === 'function') opener.focus();
    opener = null;
  });

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-privacy-open],[data-pv]') : null;
    if (!t) return;
    if (t.hasAttribute('data-privacy-open')) { if (openSettings(t)) e.preventDefault(); return; }
    var a = t.getAttribute('data-pv');
    if (a === 'all') decide(true);
    else if (a === 'none') decide(false);
    else if (a === 'save') decide(box ? box.checked : false);
    else if (a === 'custom') openSettings(t);
    else if (a === 'close') close(t.closest('dialog'));
    else if (a === 'clear') {
      try { localStorage.removeItem(KEY); localStorage.removeItem('a11y-prefs'); } catch (err) {}
      Array.prototype.slice.call(document.documentElement.classList).forEach(function (cl) {
        if (cl.indexOf('a11y-') === 0) document.documentElement.classList.remove(cl);
      });
      if (box) box.checked = false;
      say('כל מה שנשמר במכשיר נמחק.');
    }
  });

  var c = read();
  if (gcUrl) {
    if (c && c.analytics) loadGc();
    else if (!c && canModal(banner)) {
      banner.showModal();
      var f = focusables(banner); if (f.length) f[0].focus();
    }
  }
})();
