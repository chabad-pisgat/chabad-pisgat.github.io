#!/usr/bin/env python3
"""מעדכן את _data/zmanim.json ל־13 החודשים הקרובים, מ־Hebcal (פסגת זאב, ירושלים; לוח ארץ ישראל):
- לכל יום: שקיעה, מנחה (5 דק' לפני השקיעה), תאריך עברי, מה מדליקים הערב בחנוכה,
  וזמני היום (z) לפי שיטת אדמו"ר הזקן: עלות השחר, הנץ, סוף זמן ק"ש ותפילה, חצות, מנחה גדולה, פלג המנחה וצאת הכוכבים.
- לכל שבת: כניסת שבת (הדלקת נרות, 40 דקות לפני השקיעה), צאת הכוכבים בערב שבת (לקבלת שבת), צאת שבת, ופרשת השבוע.
- רשימת החגים הקרובים (לבאנר "החג הקרוב" ולעמוד "לאורך השנה").
וגם את _data/videos.json – השיעורים האחרונים מערוץ היוטיוב של הרב (פיד RSS ציבורי).
מורץ פעם בשבוע ע"י .github/workflows/update-zmanim.yml. רק ספריית התקן של פייתון.
כל ערך חיצוני נבדק (פורמט, טווח, אורך וכמות). אם משהו חריג – הסקריפט נכשל ולא נכתב כלום, וה־workflow לא דוחף."""
import json, urllib.request, datetime, os, re
import xml.etree.ElementTree as ET

LAT, LNG, TZ = 31.827, 35.245, 'Asia/Jerusalem'
MINCHA_BEFORE_SUNSET = 5
# זמני היום לפי שיטת אדמו"ר הזקן (בעל התניא), כנהוג בחב"ד – השדות של Hebcal. key באתר ← שדה ב־Hebcal, וטווח סביר (שעון ישראל, כולל קיץ)
ZMANIM = [
    ('alot', 'alosBaalHatanya', '03:00', '06:15'),
    ('netz', 'sunrise', '04:30', '07:00'),
    ('shema', 'sofZmanShmaBaalHatanya', '07:30', '10:00'),
    ('tfila', 'sofZmanTfilaBaalHatanya', '08:30', '11:00'),
    ('chatzot', 'chatzot', '11:15', '13:00'),
    ('gedola', 'minchaGedolaBaalHatanya', '11:40', '13:40'),
    ('plag', 'plagHaminchaBaalHatanya', '15:00', '19:00'),
    ('tzeit', 'tzaisBaalHatanya', '16:30', '20:45'),
]
YOUTUBE_CHANNEL = 'UCXIqBIQPPT0_9ivWZYvW5nA'   # https://www.youtube.com/@Rabbi-Siman-Kalmian
HERE = os.path.dirname(__file__)
MAX_BYTES = 2_000_000
DATE_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')
HM_RE = re.compile(r'^([01]\d|2[0-3]):[0-5]\d$')
VID_RE = re.compile(r'^[A-Za-z0-9_-]{11}$')
# טקסט עברי מ־Hebcal (תאריך, פרשה, חג): אותיות, רווחים וסימני פיסוק בסיסיים בלבד
TEXT_RE = re.compile(r'^[\u0590-\u05FF0-9 \'"״׳:()\-–,.]{1,60}$')


class BadData(Exception):
    pass


def check(cond, msg):
    if not cond:
        raise BadData(msg)


def text(v, what):
    check(isinstance(v, str) and TEXT_RE.match(v), f'bad {what}: {v!r}')
    return v


def parse_dt(iso):
    check(isinstance(iso, str) and len(iso) <= 40, 'bad timestamp')
    dt = datetime.datetime.fromisoformat(iso)
    check(dt.tzinfo is not None, 'timestamp without timezone')
    return dt


def hm_dt(dt, lo, hi):
    s = dt.strftime('%H:%M')
    check(HM_RE.match(s) and lo <= s <= hi, f'time out of range: {s}')
    return s

# חגים שמופיעים בבאנר "החג הקרוב". key = העוגן בעמוד "לאורך השנה" (השדה holiday בפעילות).
# match: איך מזהים את הפריט של Hebcal (לפי תחילת השם בעברית); skip: פריטים שלא שייכים לחג.
GROUPS = [
    ('rosh-hashana', 'ראש השנה', ('ראש השנה',), ('ראש השנה למעשר', 'ראש השנה לאילנות')),
    ('yom-kippur', 'יום כיפור', ('יום כיפור',), ()),
    ('sukkot', 'סוכות', ('סוכות',), ()),
    ('simchat-torah', 'שמחת תורה', ('שמיני עצרת', 'שמחת תורה'), ()),
    ('chanukah', 'חנוכה', ('חנוכה',), ()),
    ('tu-bishvat', 'ט״ו בשבט', ('ט״ו בשבט',), ()),
    ('purim', 'פורים', ('שושן פורים',), ('שושן פורים קטן',)),   # בירושלים חוגגים בשושן פורים
    ('pesach', 'פסח', ('פסח',), ('פסח שני',)),
    ('lag-baomer', 'ל״ג בעומר', ('ל״ג בעומר',), ()),
    ('shavuot', 'שבועות', ('שבועות',), ()),
]


def get(url, raw=False):
    req = urllib.request.Request(url, headers={'User-Agent': 'chabad-pisgat-site/1.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        check(r.status == 200, f'HTTP {r.status}')
        body = r.read(MAX_BYTES + 1)
    check(len(body) <= MAX_BYTES, 'response too large')
    if raw:
        return body
    data = json.loads(body)
    check(isinstance(data, dict), 'response is not an object')
    return data


def hm(iso):
    return iso[11:16]


def month_ranges(today, n=13):
    for k in range(n):
        y, m = today.year + (today.month - 1 + k) // 12, (today.month - 1 + k) % 12 + 1
        start = datetime.date(y, m, 1)
        end = datetime.date(y + (m == 12), m % 12 + 1, 1) - datetime.timedelta(days=1)
        yield y, m, start, end


def zmanim(today):
    days, shabbat, items, heb, fasts = {}, {}, [], {}, set()
    for y, m, start, end in month_ranges(today):
        z = get(f'https://www.hebcal.com/zmanim?cfg=json&latitude={LAT}&longitude={LNG}&tzid={TZ}&start={start}&end={end}')
        times = z.get('times', {})
        check(isinstance(times, dict), 'bad times')
        sunsets = times.get('sunset', {})
        check(isinstance(sunsets, dict) and len(sunsets) <= 31, 'bad sunset list')
        for d, iso in sunsets.items():
            check(isinstance(d, str) and DATE_RE.match(d), f'bad date key: {d!r}')
            t = parse_dt(iso)
            check(t.date().isoformat() == d, 'sunset date mismatch')
            days[d] = {'sunset': hm_dt(t, '16:00', '20:15'),
                       'mincha': hm_dt(t - datetime.timedelta(minutes=MINCHA_BEFORE_SUNSET), '15:50', '20:10')}
            zm = {}
            for key, field, lo, hi in ZMANIM:
                v = times.get(field, {})
                check(isinstance(v, dict) and d in v, f'missing {field} for {d}')
                tv = parse_dt(v[d])
                check(tv.date().isoformat() == d, f'{field} date mismatch')
                zm[key] = hm_dt(tv, lo, hi)
            check(zm['alot'] < zm['netz'] < zm['shema'] < zm['tfila'] < zm['chatzot'] < zm['gedola'] < zm['plag']
                  < days[d]['sunset'] < zm['tzeit'], f'zmanim out of order for {d}')
            days[d]['z'] = {k: v.lstrip('0') if v[0] == '0' else v for k, v in zm.items()}   # 5:06 ולא 05:06, כמו בשאר האתר
        c = get(f'https://www.hebcal.com/converter?cfg=json&start={start}&end={end}&g2h=1')
        hd = c.get('hdates', {})
        check(isinstance(hd, dict) and len(hd) <= 31, 'bad hdates list')
        for d, h in hd.items():
            check(isinstance(d, str) and DATE_RE.match(d), f'bad date key: {d!r}')
            p = h['heDateParts']
            check(isinstance(h.get('hm'), str) and h['hm'] in HMONTHS and isinstance(h.get('hd'), int) and 1 <= h['hd'] <= 30, f'bad hm/hd for {d}')
            heb[d] = (h['hm'], h['hd'])
            days.setdefault(d, {})['hebrew'] = text(f"{p['d']} ב{p['m']} {p['y']}", 'hebrew date')
        h = get(f'https://www.hebcal.com/hebcal?v=1&cfg=json&year={y}&month={m}&c=on&b=40&i=on&s=on'
                f'&latitude={LAT}&longitude={LNG}&tzid={TZ}&maj=on&min=on&mod=off&nx=off&ss=off&mf=on')
        hitems = h.get('items', [])
        check(isinstance(hitems, list) and len(hitems) <= 300, 'bad items list')
        for it in hitems:
            if not isinstance(it, dict) or it.get('category') not in ('candles', 'havdalah', 'parashat', 'holiday'):
                continue
            dt = parse_dt(it.get('date')) if 'T' in str(it.get('date')) else datetime.datetime.fromisoformat(str(it.get('date'))[:10])
            day = dt.date().isoformat()
            if it['category'] == 'candles' and dt.weekday() == 4:   # ערב שבת
                shabbat.setdefault(day, {})['candles'] = hm_dt(dt, '15:30', '19:45')
                if day in days and 'z' in days[day]:   # קבלת שבת בצאת הכוכבים של ערב שבת
                    shabbat[day]['tzeit'] = days[day]['z']['tzeit']   # תמיד אחרי 16:30, בלי אפס מוביל
            elif it['category'] == 'havdalah' and dt.weekday() == 5:  # מוצאי שבת
                fri = (dt.date() - datetime.timedelta(days=1)).isoformat()
                shabbat.setdefault(fri, {})['havdalah'] = hm_dt(dt, '16:30', '21:00')
            elif it['category'] == 'parashat':
                fri = (dt.date() - datetime.timedelta(days=1)).isoformat()
                shabbat.setdefault(fri, {})['parasha'] = text(it.get('hebrew'), 'parasha')
            elif it['category'] == 'holiday':
                name = text(it.get('hebrew'), 'holiday')
                items.append((day, name))
                title = str(it.get('title', '')).replace('\u2019', "'")
                if title in FASTS:
                    fasts.add((day, FASTS[title]))
                if name.startswith('חנוכה') and 'נר' in name and ': ' in name:
                    days.setdefault(day, {})['candles_tonight'] = text(name.split(': ', 1)[1], 'chanukah candles')
    return days, shabbat, items, heb, fasts


# ---------- תוספות ושינויים בתפילה לפי התאריך (מנהג חב"ד, ארץ ישראל, ירושלים) ----------
# כאן רק *מתי*. הטקסט עצמו נמצא ב־_data/special_days.yml, ומוצג באתר רק אחרי שהרב סימן approved: true.
# כל מפתח כאן חייב להופיע שם (validate_data.rb בודק).
HMONTHS = ('Nisan', 'Iyyar', 'Sivan', 'Tamuz', 'Av', 'Elul', 'Tishrei', 'Cheshvan', 'Kislev', 'Tevet', "Sh'vat",
           'Adar', 'Adar I', 'Adar II')
PURIM_MONTH = ('Adar', 'Adar II')   # בשנה מעוברת פורים באדר ב'; באדר א' – פורים קטן
# צומות מ־Hebcal (הוא כבר מטפל בדחייה כשהצום חל בשבת, ובתענית אסתר שמוקדמת ליום חמישי)
FASTS = {"Tzom Gedaliah": 'gedaliah', "Asara B'Tevet": 'tevet', "Ta'anit Esther": 'esther',
         "Tzom Tammuz": 'tammuz', "Tish'a B'Av": 'av'}
# תאריכים חסידיים: (חודש, יום) -> מפתח
CHASSIDIC = {
    ('Tishrei', 6): 'ch_6_tishrei', ('Kislev', 9): 'ch_9_kislev', ('Kislev', 10): 'ch_10_kislev', ('Kislev', 19): 'ch_19_kislev', ('Tevet', 24): 'ch_24_tevet',
    ("Sh'vat", 10): 'ch_10_shvat', ("Sh'vat", 22): 'ch_22_shvat', ('Nisan', 2): 'ch_2_nisan',
    ('Nisan', 11): 'ch_11_nisan', ('Nisan', 13): 'ch_13_nisan', ('Iyyar', 2): 'ch_2_iyar',
    ('Tamuz', 3): 'ch_3_tammuz', ('Tamuz', 12): 'ch_12_tammuz', ('Av', 20): 'ch_20_av',
    ('Elul', 18): 'ch_18_elul', ('Tishrei', 13): 'ch_13_tishrei', ('Cheshvan', 20): 'ch_20_cheshvan',
}
# ימים שאין אומרים בהם תחנון (מנהג חב"ד) – טיוטה לבדיקת הרב. (חודש, מיום, עד יום)
NO_TACHANUN = [
    ('Nisan', 1, 30),                    # כל חודש ניסן
    ('Iyyar', 14, 14), ('Iyyar', 18, 18),   # פסח שני, ל"ג בעומר
    ('Sivan', 1, 12),                    # מר"ח סיון עד י"ב סיון
    ('Tamuz', 12, 13),                   # י"ב–י"ג תמוז, חג הגאולה
    ('Av', 9, 9), ('Av', 15, 15),        # תשעה באב, ט"ו באב
    ('Elul', 29, 29),                    # ערב ראש השנה
    ('Tishrei', 9, 30),                  # ערב יום כיפור עד סוף תשרי
    ('Kislev', 19, 20),                  # י"ט–כ' כסלו
    ("Sh'vat", 15, 15),                  # ט"ו בשבט
    ('Adar', 14, 15), ('Adar I', 14, 15), ('Adar II', 14, 15),   # פורים ושושן פורים, פורים קטן
]


def special_days(heb, fasts):
    dates = sorted(heb)
    idx = {d: i for i, d in enumerate(dates)}
    out = {d: [] for d in dates}
    omer = {}

    def add(d, key):
        if d in out and key not in out[d]:
            out[d].append(key)

    def window(start, n, key):
        for d in dates:
            if heb[d] == start:
                for x in dates[idx[d]:idx[d] + n]:
                    add(x, key)

    def wd(d):
        return datetime.date.fromisoformat(d).weekday()   # 4 = שישי, 5 = שבת

    for d in dates:
        m, n = heb[d]
        rosh_chodesh = n == 30 or (n == 1 and m != 'Tishrei')
        chol_hamoed = (m == 'Tishrei' and 16 <= n <= 20) or (m == 'Nisan' and 16 <= n <= 20)
        if rosh_chodesh or chol_hamoed:
            add(d, 'yaaleh_veyavo')
        # הלל: שלם בסוכות ושמיני עצרת, ביום הראשון של פסח (בארץ), בשבועות ובחנוכה (נוסף למטה); חצי בר"ח ובשאר ימי פסח
        if (m == 'Tishrei' and 15 <= n <= 22) or (m == 'Nisan' and n == 15) or (m == 'Sivan' and n == 6):
            add(d, 'hallel_full')
        elif (m == 'Nisan' and 16 <= n <= 21) or rosh_chodesh:
            add(d, 'hallel_half')
        # פורים בירושלים – ט"ו באדר (באדר ב' בשנה מעוברת). פורים משולש כשט"ו חל בשבת
        if m in PURIM_MONTH and n in (14, 15, 16):
            fifteen = d if n == 15 else None
            for x in dates:
                if heb[x] == (m, 15):
                    fifteen = x
            meshulash = fifteen is not None and wd(fifteen) == 5
            if n == 15:
                add(d, 'al_hanisim_purim')
                if meshulash:
                    add(d, 'purim_meshulash_shabbat')
            elif n == 14:
                add(d, 'purim_meshulash_fri' if meshulash else 'purim_14_jerusalem')
            elif n == 16 and meshulash:
                add(d, 'purim_meshulash_sun')
        if m == 'Adar I' and n in (14, 15):
            add(d, 'purim_katan')
        # ספירת העומר: בערב של יום זה סופרים את היום הבא (ט"ו בניסן בערב = יום אחד)
        k = n - 14 if m == 'Nisan' and n >= 15 else n + 16 if m == 'Iyyar' else n + 45 if m == 'Sivan' and n <= 4 else 0
        if 1 <= k <= 49:
            add(d, 'omer')
            omer[d] = k
        if wd(d) != 5 and any(m == mm and a <= n <= b for mm, a, b in NO_TACHANUN) or (rosh_chodesh and wd(d) != 5):
            add(d, 'no_tachanun')
        if (m, n) in CHASSIDIC:
            add(d, CHASSIDIC[(m, n)])
    window(('Kislev', 25), 8, 'al_hanisim_chanukah')
    window(('Kislev', 25), 8, 'hallel_full')
    for d in dates:   # בחנוכה אין תחנון (חוץ משבת, שבה ממילא לא אומרים); ר"ח טבת בחנוכה – הלל שלם ולא חצי
        if 'al_hanisim_chanukah' in out[d]:
            if wd(d) != 5:
                add(d, 'no_tachanun')
            if 'hallel_half' in out[d]:
                out[d].remove('hallel_half')
    # משיב הרוח ומוריד הגשם – ממוסף שמיני עצרת; ותן טל ומטר – מערבית של ז' חשון (בערב ו' חשון); מוריד הטל – ממוסף יום א' של פסח.
    # מציגים תזכורת ב־30 הימים הראשונים
    window(('Tishrei', 22), 30, 'mashiv_haruach')
    window(('Cheshvan', 6), 30, 'tal_umatar')
    window(('Nisan', 15), 30, 'morid_hatal')
    for d, f in fasts:
        add(d, 'anenu')
        if f == 'av':
            add(d, 'nachem')
            add(d, 'no_tachanun')
    return {d: (k, omer.get(d)) for d, k in out.items() if k}


def holidays(items):
    out = []
    for key, name, match, skip in GROUPS:
        hits = sorted(d for d, t in items if t.startswith(match) and not t.startswith(skip) and not t.startswith('ערב'))
        if not hits:
            continue
        # מפרידים מופעים בשנים שונות (רצף של ימים צמודים = חג אחד)
        run = [hits[0]]
        for d in hits[1:]:
            if (datetime.date.fromisoformat(d) - datetime.date.fromisoformat(run[-1])).days > 2:
                out.append({'key': key, 'name': name, 'start': run[0], 'end': run[-1]})
                run = []
            run.append(d)
        out.append({'key': key, 'name': name, 'start': run[0], 'end': run[-1]})
    return sorted(out, key=lambda x: x['start'])


def videos(limit=6):
    ns = {'a': 'http://www.w3.org/2005/Atom', 'yt': 'http://www.youtube.com/xml/schemas/2015'}
    body = get(f'https://www.youtube.com/feeds/videos.xml?channel_id={YOUTUBE_CHANNEL}', raw=True)
    check(b'<!DOCTYPE' not in body and b'<!ENTITY' not in body, 'DTD in feed')   # הגנה מ־XML bombs
    root = ET.fromstring(body)
    out = []
    for e in root.findall('a:entry', ns)[:limit]:
        vid = (e.find('yt:videoId', ns).text or '').strip()
        title = ' '.join((e.find('a:title', ns).text or '').split())[:200]
        pub = (e.find('a:published', ns).text or '')[:10]
        check(VID_RE.match(vid), f'bad video id: {vid!r}')
        check(DATE_RE.match(pub), f'bad video date: {pub!r}')
        check(title and not re.search(r'[\x00-\x1f<>]', title), 'bad video title')
        out.append({'id': vid, 'title': title, 'published': pub})
    return out


def write(name, data):
    with open(os.path.join(HERE, '..', '_data', name), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))


today = datetime.date.today()
days, shabbat, items, heb, fasts = zmanim(today)
check(set(heb) <= set(days), 'hebrew dates without zmanim')
for d, (keys, omer) in special_days(heb, fasts).items():
    days[d]['add'] = keys
    if omer:
        days[d]['omer'] = omer
check(300 <= len(days) <= 410, f'unexpected number of days: {len(days)}')
check(40 <= len(shabbat) <= 60, f'unexpected number of shabbatot: {len(shabbat)}')
for d, v in days.items():
    check('sunset' in v and 'mincha' in v and 'z' in v, f'missing sunset/zmanim for {d}')
write('zmanim.json', {
    'updated': today.isoformat(),
    'source': 'Hebcal.com – פסגת זאב, ירושלים (מנחה: 5 דקות לפני השקיעה; הדלקת נרות: 40 דקות לפני השקיעה; זמני היום לפי שיטת אדמו״ר הזקן)',
    'days': dict(sorted(days.items())), 'shabbat': dict(sorted(shabbat.items())), 'holidays': holidays(items)})
print(len(days), 'days,', len(shabbat), 'shabbatot')
try:
    v = videos()
    write('videos.json', {'updated': today.isoformat(), 'channel': YOUTUBE_CHANNEL, 'items': v})
    print(len(v), 'videos')
except Exception as e:   # יוטיוב לא זמין או פיד חריג – משאירים את הרשימה הקודמת
    print('videos skipped:', e)
