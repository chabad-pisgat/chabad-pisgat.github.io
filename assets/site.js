/* פעולות קטנות באתר: סינון שיעורים, הוספה ליומן, נגן יוטיוב בלחיצה בלבד, הדפסה.
   בלי JS – הכול מוצג רגיל (טבלה מלאה, קישורים ליוטיוב וליומן גוגל). שום מידע לא נשלח מכאן לשום מקום. */
(function () {
  // ---- סינון טבלת השיעורים ----
  var f = document.querySelector('.cls-filter');
  if (f) {
    var rows = document.querySelectorAll('.cls-tbl tbody tr');
    f.hidden = false;
    f.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-aud]');
      if (!b) return;
      var v = b.getAttribute('data-aud');
      f.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      rows.forEach(function (r) {
        var ok = !v || (v === 'שבת' ? r.getAttribute('data-day') === 'שבת' : (r.getAttribute('data-aud') === v || r.getAttribute('data-aud') === 'כולם'));
        r.hidden = !ok;
      });
    });
  }

  // ---- הוספה ליומן: יוצרים קובץ ‎.ics‎ בדפדפן ומורידים אותו ----
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? pad(+m[1]) + m[2] + '00' : ''; }
  function esc(t) { return String(t || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1'); }
  function ics(b) {
    var d = b.getAttribute('data-date'), st = hhmm(b.getAttribute('data-start')), en = hhmm(b.getAttribute('data-end'));
    var wd = b.getAttribute('data-weekday'), now = new Date(), rule = '';
    if (wd !== null && wd !== '') {   // שיעור קבוע: המופע הבא באותו יום בשבוע, וחוזר כל שבוע
      var n = new Date(now); n.setDate(now.getDate() + ((+wd - now.getDay() + 7) % 7));
      d = n.getFullYear() + '-' + pad(n.getMonth() + 1) + '-' + pad(n.getDate());
      rule = 'RRULE:FREQ=WEEKLY;BYDAY=' + ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][+wd];
    }
    var dd = (d || '').replace(/-/g, ''), stamp = now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Chabad Pisgat Zeev//HE', 'BEGIN:VEVENT',
      'UID:' + dd + '-' + Math.random().toString(36).slice(2) + '@chabad-pisgat', 'DTSTAMP:' + stamp];
    if (st) {
      L.push('DTSTART;TZID=Asia/Jerusalem:' + dd + 'T' + st);
      L.push(en ? 'DTEND;TZID=Asia/Jerusalem:' + dd + 'T' + en : 'DURATION:PT' + (rule ? '1' : '2') + 'H');
    } else L.push('DTSTART;VALUE=DATE:' + dd);
    if (rule) L.push(rule);
    L.push('SUMMARY:' + esc(b.getAttribute('data-title')), 'LOCATION:' + esc(b.getAttribute('data-place')),
      'DESCRIPTION:' + esc(b.getAttribute('data-desc')), 'END:VEVENT', 'END:VCALENDAR');
    return L.join('\r\n');
  }
  document.querySelectorAll('.addcal').forEach(function (b) {
    b.hidden = false;
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      try {
        var url = URL.createObjectURL(new Blob([ics(b)], { type: 'text/calendar;charset=utf-8' }));
        var a = document.createElement('a'); a.href = url; a.download = 'chabad-pisgat.ics';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      } catch (err) {}
    });
  });

  // ---- יוטיוב: הנגן (youtube-nocookie) נטען רק אחרי לחיצה ----
  document.querySelectorAll('.vid-box[data-yt]').forEach(function (box) {
    var id = box.getAttribute('data-yt');
    if (!/^[\w-]{6,20}$/.test(id)) return;
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'vid-btn';
    btn.textContent = 'צפייה כאן';
    btn.setAttribute('aria-label', 'צפייה כאן: ' + box.getAttribute('data-title') + ' (ייטען נגן של YouTube)');
    box.appendChild(btn);
    btn.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
      f.title = box.getAttribute('data-title') || 'שיעור ביוטיוב';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.setAttribute('allowfullscreen', '');
      box.textContent = ''; box.appendChild(f); box.classList.add('on'); f.focus();
    });
  });

  // ---- הדפסה ----
  document.querySelectorAll('[data-print]').forEach(function (b) {
    b.hidden = false;
    b.addEventListener('click', function () { window.print(); });
  });
})();
