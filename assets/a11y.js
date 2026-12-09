/* תפריט נגישות קטן ומובנה (לא "תוסף"): הגדלת טקסט, ניגודיות גבוהה, הדגשת קישורים, גופן פשוט, עצירת אנימציות.
   ההעדפות נשמרות במכשיר של המבקר בלבד. נטען בראש העמוד כדי שההגדרות יחולו לפני הציור. */
/* הגנה מ־clickjacking: GitHub Pages לא מאפשר כותרת X-Frame-Options, ודפדפנים חוסמים יציאה ממסגרת.
   לכן אם האתר נטען בתוך מסגרת של אתר אחר – מסתירים את התוכן ומציגים הודעה (style.css, html.framed) */
try { if (window.top !== window.self) document.documentElement.classList.add('framed'); } catch (e) { document.documentElement.classList.add('framed'); }
(function () {
  var KEY = 'a11y-prefs', html = document.documentElement, prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
  var opts = [
    ['big', 'הגדלת טקסט'], ['contrast', 'ניגודיות גבוהה'], ['links', 'הדגשת קישורים'],
    ['font', 'גופן פשוט וקריא'], ['still', 'עצירת אנימציות']
  ];
  function apply() { opts.forEach(function (o) { html.classList.toggle('a11y-' + o[0], !!prefs[o[0]]); }); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {} }
  apply();
  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.getElementById('a11y-btn'), panel = document.getElementById('a11y-panel');
    if (!btn || !panel) return;
    var list = panel.querySelector('.a11y-opts');
    opts.forEach(function (o) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = o[1];
      b.setAttribute('aria-pressed', prefs[o[0]] ? 'true' : 'false');
      b.addEventListener('click', function () {
        prefs[o[0]] = !prefs[o[0]]; b.setAttribute('aria-pressed', prefs[o[0]] ? 'true' : 'false'); apply(); save();
        if (o[0] === 'still') location.reload();
      });
      var li = document.createElement('li'); li.appendChild(b); list.appendChild(li);
    });
    panel.querySelector('.a11y-reset').addEventListener('click', function () {
      prefs = {}; save(); apply(); list.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    });
    function open(v) { panel.hidden = !v; btn.setAttribute('aria-expanded', v ? 'true' : 'false'); if (v) list.querySelector('button').focus(); }
    btn.addEventListener('click', function () { open(panel.hidden); });
    panel.querySelector('.a11y-close').addEventListener('click', function () { open(false); btn.focus(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { open(false); btn.focus(); } });
    // מלכודת פוקוס: Tab ו-Shift+Tab מסתובבים בתוך החלונית כל עוד היא פתוחה (יציאה ב-Esc או בכפתור הסגירה)
    panel.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = panel.querySelectorAll('button,a[href]'), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  });
  // תפריט המובייל (<details>): Esc סוגר ומחזיר את הפוקוס לכפתור; לחיצה על קישור סוגרת
  document.addEventListener('DOMContentLoaded', function () {
    var menu = document.querySelector('details.menu');
    if (!menu) return;
    var sum = menu.querySelector('summary');
    menu.addEventListener('toggle', function () { sum.setAttribute('aria-expanded', menu.open ? 'true' : 'false'); });
    sum.setAttribute('aria-expanded', 'false');
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.open) { menu.open = false; sum.focus(); } });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) menu.open = false; });
  });
})();
