---
name: website-design
description: Design or restyle this website (or any Hebrew RTL site) so it looks like a real, crafted product and not generic AI output. Use whenever the user asks to redesign, restyle, "make it look like <site>", change colors/fonts/layout, add graphics, or says they don't like how the site looks. Covers capturing a reference site, writing a DESIGN.md, Hebrew typography, building, screenshot review against the reference, and accessibility (IS 5568 / WCAG AA).
---

# Website design – how to do it well

The user judges by eye, not by explanations. They have rejected designs that were "inspired by" a
reference but did not look like it. Success = when they put the reference and our page side by side,
they see the same design language. Follow every step; do not skip the side‑by‑side review.

Talk to the user in Hebrew. Do not ask questions you can answer yourself. Do the work, then show it.

## 0. Hard rules (never break)

- **Never copy** a reference site's logo, wordmark, photos, illustrations or text. Copy *layout, proportions,
  spacing, type scale, color, shapes, motion*. Recreate graphics yourself (CSS/SVG). Say this once, briefly.
- No trademarked logos/slogans of chabad.org.il. Our emblem is `_includes/emblem.svg` (may be recolored/redrawn).
- Keep: data-driven content (`_data/*.yml`, editable through `.pages.yml`), CSP in `_layouts/default.html`
  (`default-src 'self'` – fonts, images, scripts all local; `data:` images allowed), `lang="he" dir="rtl"`,
  skip link, visible focus, `prefers-reduced-motion`, `assets/hero3d.js` (needs `.hero-art[data-hero][data-three]`
  containing an element with class `.scene` and a `.hero-cap`), `assets/zmanim.js` (needs `.count[data-date]`
  with `[data-u=d|h|m]`, `#today-mincha`, `.event[data-date]`), JSON‑LD, llms.txt, robots.txt, sitemap.xml.
- Images: only ones the user supplied, or truly free (CC0/Public domain) – and only if the user wants photos.
  The user disliked stock Kotel photos; default to **no photos**, use designed graphics instead.
- Contrast: body text ≥ 4.5:1, text ≥ 24px (or ≥ 18.66px bold) ≥ 3:1, UI shapes/focus ≥ 3:1.
  Check every text/background pair with `scripts/contrast.py`. A brand color that fails as text
  is used only for shapes, and a darker variant is used for text.

## 1. Capture the reference (if the user gave a site)

1. Firecrawl `firecrawl_scrape` with `formats: ["branding","screenshot","markdown"]`, then again with
   `screenshotOptions: {fullPage: true, viewport: {width: 1280, height: 800}}` and `waitFor: 2500`.
   Download the screenshot URL with curl into the scratchpad, slice it with PIL into ~2000px strips, and LOOK at every strip.
2. Write down, with numbers measured from the screenshot (pixels at 1280 wide):
   - header: rows, heights, separators, what sits on each side (RTL!), font weight/size/letter‑spacing of nav
   - hero/banner: full‑bleed or boxed, aspect ratio, exact positions of every shape (% of width/height),
     gradient stops (sample colors with PIL `getpixel`), texture (grain? noise?), display text size and line‑height
   - content column: width and where it sits (centered? offset?), heading sizes, body size/line‑height,
     how items are separated (rules? cards? whitespace?), link style (color, arrow)
   - repeating blocks, carousels/strips, floating buttons, footer
   - corner radius, shadows, borders, motion
3. Fonts: get names from `branding`. If they are paid (e.g. Simpler, Polin, Fb*), render candidates side by side
   (see "Hebrew fonts") in Playwright next to a crop of the reference and pick the closest **by looking**.

## 2. Write DESIGN.md before coding

Create/overwrite `DESIGN.md` in the repo root: reference URL, the measured spec from step 1, chosen fonts
(and why), color tokens with contrast numbers, components list, what we deliberately did not copy.
This is the contract; the build must match it.

## 3. Build

- Rewrite `assets/style.css` from the tokens (CSS custom properties on `:root`). Edit `index.html` and
  `_layouts/default.html` structure to match the reference layout – don't just recolor the old structure.
- Fonts: download woff2 from `https://cdn.jsdelivr.net/npm/@fontsource/<name>@5/files/<name>-<subset>-<weight>-normal.woff2`
  (hebrew + latin subsets) into `assets/fonts/`, add `@font-face` with `unicode-range`, update `assets/fonts/LICENSE.txt`.
  Remove font files no longer used.
- Graphics instead of photos: CSS gradients, `clip-path`, inline SVG; grain via an SVG `feTurbulence` data URI
  (allowed by CSP `img-src data:`). Keep decorative text `aria-hidden="true"` and make sure the real heading exists in HTML.
- Numbers: check the display font's digits – some condensed Hebrew fonts have unreadable digits (Karantina's 8 looks like 0).
- RTL: use logical properties (`inset-inline-start`, `margin-inline-end`, `border-inline-start`) except where a
  physical direction is meant (e.g. an arrow that must point left: use `border-left`/`border-bottom` + rotate).
- Build: `LC_ALL=C.UTF-8 jekyll build` (and `--baseurl "" -d <scratch>/site` for local screenshots).

## 4. Review against the reference (mandatory, iterate until it matches)

Run `node .claude/skills/website-design/scripts/shoot.js <site-dir> <out-dir> [reference.png]`.
It serves the built site, takes desktop 1280 and mobile 390 full‑page screenshots, reports console errors
and horizontal overflow, and – if a reference screenshot is given – writes `compare.png` with reference and
ours side by side at the same width. Open the images and check, top to bottom:

1. Same overall structure and proportions as the reference (header rows, hero composition, column width/offset)?
2. Same type feel (weight, size ratios, tightness)? Same colors and texture?
3. Nothing overlapping by accident (decorative text over the 3D menorah, stamps over headings, floating buttons over text on mobile)?
4. Mobile: hero still composed, no clipped text, tap targets ≥ 44px, no horizontal scroll.
5. Contrast script passes for every new pair.

Fix and re-shoot. Do at least two review rounds. Only then publish.

## 5. Publish and report

- Preview artifact (existing one for this site): build with `--baseurl ""`, copy `_site`, rewrite absolute
  `href/src/srcset/data-three="/..."` to relative (`./` at root, `../` in subpages), publish with `files`
  (send `null` for files that were removed).
- Brand book artifact (Design System type): update `project/tokens.json`, `project/README.md`,
  `project/components/Cover/preview.html`, fonts, emblem asset; read `project/design-system.json` right before
  writing it, last.
- `git add -A && git commit` (session trailer lines) and `git -c push.negotiate=true push origin main`.
- Tell the user in short Hebrew: preview link, what changed, fonts chosen and why, what was intentionally not copied.

## Hebrew fonts (free, OFL, on fontsource)

| Feel | Fonts |
| --- | --- |
| Clean grotesque body (closest to Simpler / Polin / Almoni) | Assistant, Heebo, Rubik (rounder), Noto Sans Hebrew |
| Heavy display, flat terminals | Assistant 800, Heebo 900, Noto Sans Hebrew 900, Rubik 800–900 |
| Heavy rounded / friendly | Secular One, Rubik, Varela Round, Fredoka |
| Condensed poster | Karantina (digits weak), Bebas‑like: none in Hebrew – fake with tight letter‑spacing |
| Serif / classic | Frank Ruhl Libre, David Libre, Suez One, Bona Nova, Noto Serif Hebrew |
| Handwritten / playful | Amatic SC, Gveret Levin, Karantina |

To compare: write a small HTML with `@font-face` for each candidate, render the same Hebrew line in each,
screenshot with Playwright and look next to the reference crop.

## Anti‑patterns the user dislikes

- "Inspired by" designs that don't actually look like the reference.
- Generic AI look: random gradients on everything, emoji, glassmorphism everywhere, floating icon bubbles with no purpose.
- Low‑quality stock photos.
- Explaining instead of showing. Show a preview link.
