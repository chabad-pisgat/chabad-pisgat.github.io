#!/usr/bin/env python3
"""מעדכן את _data/zmanim.json: שקיעה ומנחה (5 דק' לפני השקיעה) לכל יום, והדלקת נרות וצאת שבת לכל שבת,
ל־13 החודשים הקרובים, מ־Hebcal (פסגת זאב, ירושלים – הדלקת נרות 40 דקות לפני השקיעה).
מורץ פעם בחודש ע"י .github/workflows/update-zmanim.yml. רק ספריית התקן של פייתון."""
import json, urllib.request, datetime, os
LAT, LNG, TZ = 31.827, 35.245, 'Asia/Jerusalem'
MINCHA_BEFORE_SUNSET = 5
def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'chabad-pisgat-site/1.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)
def hm(iso): return iso[11:16]
today = datetime.date.today()
days, shabbat = {}, {}
for k in range(13):
    y, m = today.year + (today.month - 1 + k) // 12, (today.month - 1 + k) % 12 + 1
    start = datetime.date(y, m, 1)
    end = (datetime.date(y + (m == 12), m % 12 + 1, 1) - datetime.timedelta(days=1))
    z = get(f'https://www.hebcal.com/zmanim?cfg=json&latitude={LAT}&longitude={LNG}&tzid={TZ}&start={start}&end={end}')
    for d, iso in z['times']['sunset'].items():
        t = datetime.datetime.fromisoformat(iso)
        days[d] = {'sunset': hm(iso), 'mincha': (t - datetime.timedelta(minutes=MINCHA_BEFORE_SUNSET)).strftime('%H:%M')}
    h = get(f'https://www.hebcal.com/hebcal?v=1&cfg=json&year={y}&month={m}&c=on&b=40&latitude={LAT}&longitude={LNG}&tzid={TZ}'
            '&maj=off&min=off&mod=off&nx=off&ss=off&mf=off&s=off')
    for it in h['items']:
        dt = datetime.datetime.fromisoformat(it['date'])
        if it['category'] == 'candles' and dt.weekday() == 4:   # ערב שבת
            shabbat.setdefault(dt.date().isoformat(), {})['candles'] = hm(it['date'])
        elif it['category'] == 'havdalah' and dt.weekday() == 5:  # מוצאי שבת
            fri = (dt.date() - datetime.timedelta(days=1)).isoformat()
            shabbat.setdefault(fri, {})['havdalah'] = hm(it['date'])
out = {'updated': today.isoformat(), 'source': 'Hebcal.com – פסגת זאב, ירושלים (מנחה: 5 דקות לפני השקיעה; הדלקת נרות: 40 דקות לפני השקיעה)',
       'days': dict(sorted(days.items())), 'shabbat': dict(sorted(shabbat.items()))}
path = os.path.join(os.path.dirname(__file__), '..', '_data', 'zmanim.json')
with open(path, 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
print(len(days), 'days,', len(shabbat), 'shabbatot')
