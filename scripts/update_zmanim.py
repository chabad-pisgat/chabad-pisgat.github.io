#!/usr/bin/env python3
"""מעדכן את _data/zmanim.json: שקיעה ומנחה (5 דק' לפני השקיעה) לכל יום, והדלקת נרות וצאת שבת לכל שבת,
ל־13 החודשים הקרובים, מ־Hebcal (פסגת זאב, ירושלים – הדלקת נרות 40 דקות לפני השקיעה).
מורץ פעם בחודש ע"י .github/workflows/update-zmanim.yml. רק ספריית התקן של פייתון.
כל ערך מ־Hebcal נבדק (פורמט, טווח וכמות). אם משהו חריג – הסקריפט נכשל ולא נכתב כלום, וה־workflow לא דוחף."""
import json, urllib.request, datetime, os, re
LAT, LNG, TZ = 31.827, 35.245, 'Asia/Jerusalem'
MINCHA_BEFORE_SUNSET = 5
MAX_BYTES = 2_000_000
DATE_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')
HM_RE = re.compile(r'^([01]\d|2[0-3]):[0-5]\d$')

class BadData(Exception):
    pass

def check(cond, msg):
    if not cond:
        raise BadData(msg)

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'chabad-pisgat-site/1.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        check(r.status == 200, f'HTTP {r.status}')
        body = r.read(MAX_BYTES + 1)
    check(len(body) <= MAX_BYTES, 'response too large')
    data = json.loads(body)
    check(isinstance(data, dict), 'response is not an object')
    return data

def parse_dt(iso):
    check(isinstance(iso, str) and len(iso) <= 40, 'bad timestamp')
    dt = datetime.datetime.fromisoformat(iso)
    check(dt.tzinfo is not None, 'timestamp without timezone')
    return dt

def hm(dt, lo, hi):
    """שעה כ־HH:MM, ובדיקה שהיא בטווח סביר (lo..hi)."""
    s = dt.strftime('%H:%M')
    check(HM_RE.match(s) and lo <= s <= hi, f'time out of range: {s}')
    return s

today = datetime.date.today()
days, shabbat = {}, {}
for k in range(13):
    y, m = today.year + (today.month - 1 + k) // 12, (today.month - 1 + k) % 12 + 1
    start = datetime.date(y, m, 1)
    end = (datetime.date(y + (m == 12), m % 12 + 1, 1) - datetime.timedelta(days=1))
    z = get(f'https://www.hebcal.com/zmanim?cfg=json&latitude={LAT}&longitude={LNG}&tzid={TZ}&start={start}&end={end}')
    sunsets = z.get('times', {}).get('sunset', {})
    check(isinstance(sunsets, dict) and len(sunsets) <= 31, 'bad sunset list')
    for d, iso in sunsets.items():
        check(isinstance(d, str) and DATE_RE.match(d), f'bad date key: {d!r}')
        datetime.date.fromisoformat(d)
        t = parse_dt(iso)
        check(t.date().isoformat() == d, 'sunset date mismatch')
        days[d] = {'sunset': hm(t, '16:00', '20:15'),
                   'mincha': hm(t - datetime.timedelta(minutes=MINCHA_BEFORE_SUNSET), '15:50', '20:10')}
    h = get(f'https://www.hebcal.com/hebcal?v=1&cfg=json&year={y}&month={m}&c=on&b=40&latitude={LAT}&longitude={LNG}&tzid={TZ}'
            '&maj=off&min=off&mod=off&nx=off&ss=off&mf=off&s=off')
    items = h.get('items', [])
    check(isinstance(items, list) and len(items) <= 200, 'bad items list')
    for it in items:
        if not isinstance(it, dict) or it.get('category') not in ('candles', 'havdalah'):
            continue
        dt = parse_dt(it.get('date'))
        if it['category'] == 'candles' and dt.weekday() == 4:   # ערב שבת
            shabbat.setdefault(dt.date().isoformat(), {})['candles'] = hm(dt, '15:30', '19:45')
        elif it['category'] == 'havdalah' and dt.weekday() == 5:  # מוצאי שבת
            fri = (dt.date() - datetime.timedelta(days=1)).isoformat()
            shabbat.setdefault(fri, {})['havdalah'] = hm(dt, '16:30', '21:00')

check(300 <= len(days) <= 410, f'unexpected number of days: {len(days)}')
check(40 <= len(shabbat) <= 60, f'unexpected number of shabbatot: {len(shabbat)}')
out = {'updated': today.isoformat(), 'source': 'Hebcal.com – פסגת זאב, ירושלים (מנחה: 5 דקות לפני השקיעה; הדלקת נרות: 40 דקות לפני השקיעה)',
       'days': dict(sorted(days.items())), 'shabbat': dict(sorted(shabbat.items()))}
path = os.path.join(os.path.dirname(__file__), '..', '_data', 'zmanim.json')
with open(path, 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
print(len(days), 'days,', len(shabbat), 'shabbatot')
