/* זמני תפילה: נטענים מ־assets/zmanim-data.json (מתעדכן אוטומטית פעם בחודש מ־Hebcal, ראו scripts/update_zmanim.py).
   אם אין נתונים להיום – חישוב שקיעה מקומי (נוסחת NOAA, בקירוב). מנחה וערבית = 5 דק' לפני השקיעה;
   כניסת שבת = הדלקת הנרות (40 דק' לפני השקיעה, ומנחה באותה שעה); קבלת שבת = צאת הכוכבים בערב שבת; צאת שבת = 8.5°.
   זמני היום (data-zm) לפי שיטת אדמו"ר הזקן, מ־days[היום].z. */
(function () {
  var me = document.currentScript, src = me && me.getAttribute('data-json');
  var tz = 'Asia/Jerusalem';
  var ymd = function (d) { return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d); };
  var td = ymd(new Date());
  /* הסתרת אירועים שעברו, למקרה שהאתר עוד לא נבנה מחדש היום */
  document.querySelectorAll('.event[data-date]').forEach(function (li) { if (li.getAttribute('data-date') < td) li.hidden = true; });
  var el = document.getElementById('today-mincha'), sh = document.getElementById('shabbat-note');
  var zs = document.querySelectorAll('[data-z]');
  if (!el && !sh && !zs.length && !document.querySelector('[data-zm],[data-add]')) return;
  var LAT = 31.827, LNG = 35.245, rad = Math.PI / 180;
  var fmt = new Intl.DateTimeFormat('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: tz });
  function sunsetUTC(date) {
    var start = Date.UTC(date.getFullYear(), 0, 0);
    var n = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 864e5);
    var g = 2 * Math.PI / 365 * (n - 1 + (18 - 12) / 24);
    var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(LAT * rad) * Math.cos(dec)) - Math.tan(LAT * rad) * Math.tan(dec)) / rad;
    return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) + (720 - 4 * (LNG - ha) - eq) * 6e4);
  }
  function addMin(d, m) { return fmt.format(new Date(d.getTime() + m * 6e4)); }
  function paint(data) {
    var now = new Date(), day = data && data.days && data.days[td];
    var sunset = day ? day.sunset : fmt.format(sunsetUTC(now));
    var mincha = day ? day.mincha : addMin(sunsetUTC(now), -5);
    /* ערב השבת הקרובה (שישי) */
    var fri = new Date(now); fri.setDate(now.getDate() + ((5 - now.getDay() + 7) % 7));
    if (now.getDay() === 6) fri.setDate(now.getDate() - 1);
    var sb = data && data.shabbat && data.shabbat[ymd(fri)];
    var candles = sb && sb.candles ? sb.candles : addMin(sunsetUTC(fri), -40);
    var havdalah = sb && sb.havdalah, kabbalat = sb && sb.tzeit;
    var zm = day && day.z;
    document.querySelectorAll('[data-add]').forEach(function (box) {
      var add = (day && day.add) || [], any = false;
      box.querySelectorAll('[data-k]').forEach(function (li) {
        var on = add.indexOf(li.getAttribute('data-k')) >= 0; li.hidden = !on; any = any || on;
      });
      box.querySelectorAll('[data-omer]').forEach(function (o) { if (day && day.omer) o.textContent = day.omer; });
      if (day) box.hidden = !any;
    });
    document.querySelectorAll('[data-zm]').forEach(function (x) {
      var k = x.getAttribute('data-zm'), v = k === 'sunset' ? (day && day.sunset) : (zm && zm[k]);
      if (v) x.textContent = v;
    });
    var off = new Intl.DateTimeFormat('en', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(now).find(function (x) { return x.type === 'timeZoneName'; });
    var summer = off && /\+3/.test(off.value);
    zs.forEach(function (z) {
      var k = z.getAttribute('data-z');
      if (k === 'mincha') z.textContent = mincha;
      else if (k === 'candles') z.textContent = candles;
      else if (k === 'kabbalat') { if (kabbalat) z.textContent = kabbalat; }
      else if (k === 'havdalah') { if (havdalah) z.textContent = havdalah; }
      else if (k === 'zm-date') { if (day && day.hebrew) z.textContent = day.hebrew; }
      else if (k === 'hebrew') { if (day && day.hebrew) z.textContent = day.hebrew; }
      else if (k === 'parasha') { if (sb && sb.parasha) z.textContent = sb.parasha; }
      else if (k === 'holiday-when') holidayWhen(z);
      else if (off && z.hasAttribute('data-winter')) z.textContent = z.getAttribute(summer ? 'data-summer' : 'data-winter');
    });
    function holidayWhen(z) {
      var box = z.closest('[data-hol-start]'); if (!box) return;
      var s0 = box.getAttribute('data-hol-start'), e0 = box.getAttribute('data-hol-end');
      if (e0 < td) { box.hidden = true; return; }
      var n = Math.round((Date.parse(s0) - Date.parse(td)) / 864e5);
      if (n <= 0) z.textContent = day && day.candles_tonight ? 'הערב מדליקים ' + day.candles_tonight : 'חג שמח!';
      else z.textContent = n === 1 ? 'מחר' : 'בעוד ' + n + ' ימים';
    }
    if (el) { el.textContent = 'היום: שקיעה ב־' + sunset + ', מנחה וערבית ב־' + mincha + '.'; el.hidden = false; }
    if (sh) {
      var ks = sh.getAttribute('data-kabbalat') || kabbalat;
      sh.textContent = 'השבת: כניסת שבת (הדלקת נרות) ב־' + candles + ', ומנחה באותה שעה.' +
        (ks ? ' קבלת שבת ב־' + ks + (sh.getAttribute('data-kabbalat') ? '.' : ' (צאת הכוכבים).') : '') +
        (havdalah ? ' צאת שבת ב־' + havdalah + ', וערבית מיד אחר כך.' : ' ערבית מיד בצאת השבת.');
      sh.hidden = false;
    }
  }
  try {
    if (src && window.fetch) fetch(src).then(function (r) { return r.ok ? r.json() : null; }).then(paint, function () { paint(null); });
    else paint(null);
  } catch (e) { try { paint(null); } catch (e2) {} }
})();

/* ספירה לאחור לאירוע הבא – לפי שעון ישראל */
(function () {
  var box = document.querySelector('.count[data-date]');
  if (!box) return;
  var d = box.getAttribute('data-date'), t = box.getAttribute('data-time') || '00:00';
  if (!/^\d{1,2}:\d{2}$/.test(t)) t = '00:00';
  var m = +d.slice(5, 7), off = (m >= 4 && m <= 10) ? '+03:00' : '+02:00';
  var target = new Date(d + 'T' + (t.length === 4 ? '0' + t : t) + ':00' + off).getTime();
  function tick() {
    var ms = target - Date.now();
    if (ms <= 0) { box.hidden = true; return; }
    var mins = Math.floor(ms / 60000);
    box.querySelector('[data-u=d]').textContent = Math.floor(mins / 1440);
    box.querySelector('[data-u=h]').textContent = Math.floor(mins / 60) % 24;
    box.querySelector('[data-u=m]').textContent = mins % 60;
    box.hidden = false;
  }
  tick(); setInterval(tick, 30000);
})();
