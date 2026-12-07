#!/usr/bin/env python3
"""Contrast checker (WCAG 2 / IS 5568).
Usage: contrast.py FG BG [FG BG ...]   e.g.  contrast.py "#E3000F" "#fff" "#FF5A00" "#FFF06A"
Prints ratio and which levels pass (normal text 4.5, large text/UI 3.0)."""
import sys
def lum(h):
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(c * 2 for c in h)
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
a = sys.argv[1:]
if not a or len(a) % 2: sys.exit(__doc__)
bad = 0
for fg, bg in zip(a[::2], a[1::2]):
    x, y = lum(fg), lum(bg); r = (max(x, y) + .05) / (min(x, y) + .05)
    lv = 'text OK' if r >= 4.5 else ('large text / UI only' if r >= 3 else 'FAIL – shapes/decoration only')
    bad += r < 3
    print(f'{fg} on {bg}: {r:.2f}:1  {lv}')
sys.exit(1 if bad else 0)
