#!/usr/bin/env python3
"""מעדכן את _data/zmanim.json ל־13 החודשים הקרובים, מ־Hebcal (פסגת זאב, ירושלים; לוח ארץ ישראל):
- לכל יום: שקיעה, מנחה (5 דק' לפני השקיעה), תאריך עברי, ומה מדליקים הערב בחנוכה.
- לכל שבת: הדלקת נרות (40 דקות לפני השקיעה), צאת שבת, ופרשת השבוע.
- רשימת החגים הקרובים (לבאנר "החג הקרוב" ולעמוד "לאורך השנה").
וגם את _data/videos.json – השיעורים האחרונים מערוץ היוטיוב של הרב (פיד RSS ציבורי).
מורץ פעם בשבוע ע"י .github/workflows/update-zmanim.yml. רק ספריית התקן של פייתון."""
import json, urllib.request, datetime, os
import xml.etree.ElementTree as ET

LAT, LNG, TZ = 31.827, 35.245, 'Asia/Jerusalem'
MINCHA_BEFORE_SUNSET = 5
YOUTUBE_CHANNEL = 'UCXIqBIQPPT0_9ivWZYvW5nA'   # https://www.youtube.com/@Rabbi-Siman-Kalmian
HERE = os.path.dirname(__file__)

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
        return r.read() if raw else json.load(r)


def hm(iso):
    return iso[11:16]


def month_ranges(today, n=13):
    for k in range(n):
        y, m = today.year + (today.month - 1 + k) // 12, (today.month - 1 + k) % 12 + 1
        start = datetime.date(y, m, 1)
        end = datetime.date(y + (m == 12), m % 12 + 1, 1) - datetime.timedelta(days=1)
        yield y, m, start, end


def zmanim(today):
    days, shabbat, items = {}, {}, []
    for y, m, start, end in month_ranges(today):
        z = get(f'https://www.hebcal.com/zmanim?cfg=json&latitude={LAT}&longitude={LNG}&tzid={TZ}&start={start}&end={end}')
        for d, iso in z['times']['sunset'].items():
            t = datetime.datetime.fromisoformat(iso)
            days[d] = {'sunset': hm(iso), 'mincha': (t - datetime.timedelta(minutes=MINCHA_BEFORE_SUNSET)).strftime('%H:%M')}
        c = get(f'https://www.hebcal.com/converter?cfg=json&start={start}&end={end}&g2h=1')
        for d, h in c['hdates'].items():
            p = h['heDateParts']
            days.setdefault(d, {})['hebrew'] = f"{p['d']} ב{p['m']} {p['y']}"
        h = get(f'https://www.hebcal.com/hebcal?v=1&cfg=json&year={y}&month={m}&c=on&b=40&i=on&s=on'
                f'&latitude={LAT}&longitude={LNG}&tzid={TZ}&maj=on&min=on&mod=off&nx=off&ss=off&mf=on')
        for it in h['items']:
            dt = datetime.datetime.fromisoformat(it['date'])
            day = dt.date().isoformat()
            if it['category'] == 'candles' and dt.weekday() == 4:   # ערב שבת
                shabbat.setdefault(day, {})['candles'] = hm(it['date'])
            elif it['category'] == 'havdalah' and dt.weekday() == 5:  # מוצאי שבת
                fri = (dt.date() - datetime.timedelta(days=1)).isoformat()
                shabbat.setdefault(fri, {})['havdalah'] = hm(it['date'])
            elif it['category'] == 'parashat':
                fri = (dt.date() - datetime.timedelta(days=1)).isoformat()
                shabbat.setdefault(fri, {})['parasha'] = it['hebrew']
            elif it['category'] == 'holiday':
                items.append((day, it['hebrew']))
                if it['hebrew'].startswith('חנוכה') and 'נר' in it['hebrew']:
                    days.setdefault(day, {})['candles_tonight'] = it['hebrew'].split(': ', 1)[1]
    return days, shabbat, items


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
    root = ET.fromstring(get(f'https://www.youtube.com/feeds/videos.xml?channel_id={YOUTUBE_CHANNEL}', raw=True))
    return [{'id': e.find('yt:videoId', ns).text, 'title': e.find('a:title', ns).text.strip(),
             'published': e.find('a:published', ns).text[:10]} for e in root.findall('a:entry', ns)[:limit]]


def write(name, data):
    with open(os.path.join(HERE, '..', '_data', name), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))


today = datetime.date.today()
days, shabbat, items = zmanim(today)
write('zmanim.json', {
    'updated': today.isoformat(),
    'source': 'Hebcal.com – פסגת זאב, ירושלים (מנחה: 5 דקות לפני השקיעה; הדלקת נרות: 40 דקות לפני השקיעה)',
    'days': dict(sorted(days.items())), 'shabbat': dict(sorted(shabbat.items())), 'holidays': holidays(items)})
print(len(days), 'days,', len(shabbat), 'shabbatot')
try:
    v = videos()
    write('videos.json', {'updated': today.isoformat(), 'channel': YOUTUBE_CHANNEL, 'items': v})
    print(len(v), 'videos')
except Exception as e:   # יוטיוב לא זמין – משאירים את הרשימה הקודמת
    print('videos skipped:', e)
