# DESIGN.md – בית חב"ד פסגת זאב

**Reference:** https://kidmat-h.com/ – one-to-one twin of its layout, proportions, type scale, colors, rules and motion.
**Not copied:** logo, wordmark, photos/renders, texts, the paid fonts (Leon / Leon Product). Only our own photos
(`assets/images/*`) and CSS/SVG graphics. Our emblem (`_includes/emblem.svg`) is the Chabad‑colored flame.

## Measured spec (1280px, from live capture)
- **Container** 1320px standard site width (Dec 2026, owner's request – was 1040px): `--w:1320px`, side gutters
  `--gut:clamp(24px,3vw,40px)` → 1203px at 1280, 1320px at 1440; mobile 24px gutters (unchanged).
- **Header** 80px, transparent on white; navy 1px rule at the bottom of the container. Right: emblem + two‑line name
  (light / regular, 30–33px, tight). Nav 18px, 32px gaps, underline grows on hover. Far left: "צרו קשר" + long thin arrow (72px line).
  ≤1100px: burger (`<details>`).
- **Hero** h1 84.5px / line‑height .85: line 1 light (300), line 2 bold (700). Subtitle 24px/1 two lines, bottom‑aligned; link + arrow at far left.
  Image box 1040×520 (2:1; mobile 342×550), zoom‑out/fade‑in on load. This is `.hero-art[data-hero][data-three]` (3D menorah slot).
- **Stats** 4 equal columns: value 25.6px bold (counts up), label 18px; navy rule under the row.
- **Section heads** 200px above; h2 42.24px/1 two lines (light + bold) right, link+arrow bottom‑left, navy rule 30px below.
- **Cards** (לאורך השנה): 4 visible, 242×290 image, 24px gap, white notch 96×48 at the bottom‑right with arrow; title 24 bold;
  meta 18px with 1px vertical separators. Horizontal scroll‑snap row (thin navy scrollbar). Mobile: stacked.
- **About**: right – 120px bold display ("בואו / כמו שאתם") with a shuffling tilted photo stack + lime chevron, 42px h2, 24px link;
  left – 447px column of 42px light text revealed letter by letter on scroll (ghost navy 50% → navy).
- **Accordion** (פעילות קבועה): right column 446px – title one line, light rules #d4d6df, items 24px bold, arrow appears on open;
  left 494px photo mosaic (tall 224 + two stacked, 8px gaps). FAQ reuses it mirrored.
- **Events**: expanding panels 400px tall, 8px gaps; first/hovered/focused panel grows ×3.1; slate #50577F, white text, notch+arrow.
- **Footer** = contact: brand, three 38px navy squares (phone / WhatsApp / YouTube), contacts; two link columns; 320px column with
  underlined rows (Waze / Maps / WhatsApp) and a 50px navy button; navy rule + © bar.
- Corners: square everywhere (radius 0). No shadows except the small photo stack.

## Fonts
Leon is paid. Compared side by side (Rubik, Heebo, Noto Sans Hebrew, IBM Plex Hebrew, Miriam Libre, Fredoka, Assistant) against crops of the
reference: **Fredoka** (OFL) has Leon's wide geometric Hebrew, square‑round ם/ס and a very heavy 700 – closest by eye. Fredoka's Latin
digits are narrow, so digits use **Rubik** (wide, like Leon's) through a digits‑only `@font-face` (`Digits`). Weights: 300/400/600/700.

## Colors – the branch logo's burgundy
The site uses the colors of the Chabad logo the branch sent (`assets/images/logo.webp`): burgundy #650B24 and white.
kidmat's navy role is taken by the logo burgundy.
| Token | Hex | Use | Contrast |
| --- | --- | --- | --- |
| `--navy` (logo burgundy) | #650B24 | headings, display, rules, links, button, footer squares, hero banner | 12.9:1 |
| `--red` | #7E1531 | tiles, event panels | white on it 10.3:1 |
| `--deep` | #460717 | tiles, event panels | white on it 16.1:1 |
| `--lime` | #B8476A | shapes only (chevron, diagonal) | – |
| `--ink` | #1a1a1a | body text | 17.4:1 |
| `--mute` | #5c5c5c | secondary text | 6.7:1 |
| `--ghost` | burgundy @50% | not‑yet‑revealed 42px text | large text |

Logo: `assets/images/logo.webp` (CMS field `logo`) in header and footer. The logo is always shown whole – flag together with the text beside it (owner's request). As a decorative motif the full logo
is a transparent burgundy cut‑out (`assets/images/logo-cut.webp`, `_includes/flag.html`), white (CSS filter) on banners and tiles.
Favicon: `assets/favicon.png` (the flag only – the text is unreadable at 16px).

## Motion (all off with prefers-reduced-motion)
Fade‑up on scroll (`.rv`, staggered), stat count‑up, letter reveal, photo stack shuffle, hero zoom‑out, arrow lines grow on hover,
card image zoom, panel expansion, accordion fade. Script: `assets/fx.js` (no JS → everything visible, fully colored).

## No photos (owner's decision, Dec 2026)
The site has no photos and no image slots. Every place that held a photo is a designed banner:
- Hero `.hero-art .scene.bn-hero`: grainy red radial gradient (#ff3a1f → #E3000F → #8a0009), glowing orange/yellow "sun",
  the Chabad flame large, "בית חם / לכל יהודי" white 112px light/bold, address under a white hairline. The 3D menorah slot is kept.
- Holiday cards / people: `.tile` – solid Chabad red / dark red / deep red / black with grain, the "when" (or role) in white
  32–56px, a big translucent white flame bottom‑left that lifts on hover, white notch + arrow.
- About: the small Chabad flame swaying next to the orange chevron. Accordion mosaic: three banner tiles (בית הכנסת / שבת / תניא).
Image fields were removed from the CMS (`.pages.yml`); only the logo field remains.

## Pages (owner's request: every area is its own page)
`/` home – hero banner, prayer‑time stats, "מה יש אצלנו" grid of 5 linked tiles. `/weekly/` תפילות ושיעורים (accordion + mosaic),
`/year/` לאורך השנה (4‑column card grid), `/events/` אירועים (expanding panels + countdown), `/about/` עלינו ("מעל 30 שנה" + people),
`/faq/` שאלות נפוצות. Each inner page opens with `.page-head` (two‑tone 64px h1 + link, burgundy rule). Shared Liquid setup in
`_includes/vars.html`; the footer (contact) is on every page and "צרו קשר" links to `#contact`.

## Additions (Dec 2026, after the Chabad-sites survey)
`/services/` במעגל החיים (from `_data/services.yml`; only `active: true` items show; drafts wait for the rabbi), `/donate/`
לתרומה והקדשות (every payment field in `site.yml` hidden while empty), `/calendar.ics` (subscribable iCal of events +
weekly classes). Home: holiday strip (`.hol`, from Hebcal holidays in `_data/zmanim.json`), Hebrew date + parasha next to
the times, special times (`_data/special_times.yml`), "במה אפשר לעזור?" chips, 8 tiles (4×2). Weekly: classes table with
audience filter (`_data/classes.yml`), recorded lessons (`_data/videos.json`, YouTube player loads only on click –
CSP `frame-src https://www.youtube-nocookie.com`), print styles. Year: holiday dates this year + "בקצרה". Events: Google
Calendar / .ics buttons, optional WhatsApp/form registration. Header nav: 8 links at 16px/18px gap (15px/13px ≤1180px), "בית"
only in the burger menu. Behaviour in `assets/site.js`; no data leaves the browser.
Gallery was not added: the owner decided on no photos.

## Hero image (owner-supplied, Dec 2026)
The 150px slogan strip was replaced by the owner's night image of Pisgat Ze'ev East with golden streets and a "בית חב"ד" pin
(`assets/images/hero-map-1920/1280.webp`, portrait crop `hero-map-mobile.webp` around the pin). The image's own lettering
(top-left) was removed by inpainting; on it sits our text in Fredoka: "כל הלב" 300 white / "לכל אחד" 700 gold #f3c565,
hairline + "בית חב"ד פסגת זאב מזרח" (hidden on mobile so the pin stays clear). Mobile adds a dark top gradient for contrast.
This is the one photo on the site; the "no photos" rule still holds elsewhere.

## Standard width, no fade (Dec 2026, owner's request)
- The site is no longer a narrow centered column: `.wrap` = `min(1320px, 100% − 2×clamp(24px,3vw,40px))`. Header, hero,
  prayer times, grids and footer all span it. Nav grows to 17px / 28px gaps from 1360px.
- Rebalanced for the wider column: home grid 4×2, year cards 4 columns, recorded lessons 4 columns (≥1200px),
  accordion + mosaic 1fr/1fr, about 1fr/560px, FAQ 480px/1fr, footer 1.4fr/1fr/1fr/380px. ≤1100px and mobile as before.
- **Hero image: no fade.** Clean rectangle with sharp edges, inside the container on desktop, full-bleed on mobile (4:5).
  No mask, no blurred navy "cloud", no overlay gradient – on any screen. Slogan readability comes from a text-shadow on the
  letters only. Do not reintroduce `mask-image`/`filter:blur` halos around images anywhere on the site.

## Hero – full‑bleed (Dec 2026)
The night‑map photo spans the full browser width under the header (height clamp(520px,46vw,720px); mobile 4:5), no fade.
The page h1 "בית חב"ד / פסגת זאב" sits inside the photo on its dark left side (white light + gold #f3c565 bold), with
"כל הלב לכל אחד", one line of intro and two buttons (gold "זמני תפילה", outline "צרו קשר"). The separate title block
above the photo was removed (no repetition). Mobile: title at the top of the photo, buttons at its bottom.

## Zmanim & prayer additions (Dec 2026)
- Home times card: 3×2 grid – weekday row (שחרית, מנחה וערבית, שחרית שבת) and Shabbat row (כניסת שבת, קבלת שבת בצאת הכוכבים, צאת שבת).
- `/weekly/#zmanim` "זמני היום": 9 rows (name right, time left, light rules), 3 columns desktop / 2 tablet / 1 phone, method note under it.
  Times follow the Alter Rebbe (Hebcal `*BaalHatanya` fields = chabad.org's method).
- "היום בתפילה" box (`_includes/day-additions.html`): burgundy start-border, very light burgundy tint, title bold burgundy + one line.
  Text only from `_data/special_days.yml` rows with `approved: true`.
