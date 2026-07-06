# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Single-page landing site for Junto 21, a monthly application-only dinner series by 21st. Plain static HTML/CSS/JS — no build step, no framework, no package.json. GSAP + ScrollTrigger and Lenis are loaded from CDN in `index.html`.

## Running

```sh
npx --yes serve -l 4173 .
```

(`.claude/launch.json` defines this as the preview server. Python's http.server does not work on this machine — macOS denies it Desktop access.)

### Headless verification (important)

Playwright 1.61 is installed globally; resolve it with `NODE_PATH=$(npm root -g) node script.js`. Scratch scripts from past sessions live under the session scratchpad.

- **Drive scrolling with real wheel events** (`page.mouse.wheel(0, dy)` after `page.mouse.move` over the page), not `window.scrollTo`. Lenis intercepts the wheel and owns the scroll position; `window.scrollTo` bypasses Lenis entirely, so it silently "works" in a test while the real page is broken. Every scroll bug here hides on the wheel path.
- Lenis momentum overshoots — to land on a specific dive progress, step in small wheel deltas (~130px) and settle ~1.2s, or you'll fly past the frame you wanted.
- The dive and the gallery are both **pinned**, so `element.offsetTop` reads through pin-spacers and is unreliable for targeting; scroll by absolute `scrollY` instead.

## Architecture

Three files: `index.html`, `css/style.css`, `js/main.js`.

The signature interaction is a scroll-driven "dive through the logo", modeled on podium.global — see the `reference_scroll_showcase_*.png` screenshots and the saved copy of that site in `podium.global/`.

### Scroll spine (Lenis + ScrollTrigger)

- Lenis provides smooth scrolling and is wired to ScrollTrigger in `main.js` (`lenis.on("scroll", ScrollTrigger.update)`; `gsap.ticker.add(t => lenis.raf(t * 1000))`; `lagSmoothing(0)`). It is only enabled when not `prefers-reduced-motion`.
- **Never add `scroll-behavior: smooth` to CSS.** It fights Lenis (the browser re-animates the scroll position Lenis just set) and the page ends up stuck a few px from the top — this exact bug bit us once. Reduced-motion users have no Lenis and fall back to `scrollIntoView`/`window.scrollTo`.
- Nav links and the home mark route through `lenis.scrollTo(...)` for the glide (with non-Lenis fallbacks).

### The dive (`#zoom`, pinned)

- A fixed starfield canvas (`#stars`) sits behind everything (the "dark universe").
- `#diveStage` wraps everything that dives: the void images and the paper punch-out. The warp + chromatic-aberration SVG filter (`#dive-warp`, defined inline in `index.html`) is mounted on it **only during the dive** via the `.is-warping` class (toggled by the ScrollTrigger `onToggle`), so the static sections never pay the filter cost.
- `.overlay` is a white layer with the wordmark **subtracted as an alpha mask** — the letters are literal holes to the void. The mask is generated at runtime in `layout()`: a canvas is filled white, the logo punched out with `destination-out`, oversampled 3× for crisp edges deep into the zoom, applied via `mask-image` data URL.
- `.void-field` (`#voidImages`) holds the dinner polaroids behind the overlay, so they show through the letter holes **from load** (`opacity: 1` in CSS — do not re-hide it). During the dive they scale toward the viewer and fade as we punch through.
- The pinned GSAP timeline (`end: +=300%`, `scrub: 0.9`, `snap: { snapTo: [0,1] }`) scales the overlay to 42× around a `transform-origin` inside the black of the "2" (`DIVE_X`/`DIVE_Y` fractions of the logo image — tune to move the dive target). The `snap` makes the dive settle on the hero or fully-through, not mid-dive.
- Warp/aberration are animated by tweening **SVG filter primitive attributes** (`#diveDisp` scale, `#diveR`/`#diveB` dx/dy) via GSAP's attr plugin on the scrubbed timeline. Increase these for more effect; they swell mid-dive and relax at punch-through.
- All geometry (mask, glow image, both transform-origins) comes from the single `layout()` function, re-run on resize and ScrollTrigger `refreshInit`. Origins must be set through `gsap.set` (not plain style) or GSAP's transform cache overrides them.

### The gallery fly-through (`#gallery`, pinned)

- A pinned, scroll-scrubbed **3D dolly past the dinner photos** (`initFlythrough` in main.js) — same pin pattern as the dive. The `.fly` photos live in a `preserve-3d` world (`#flyWorld`) at different `translateZ` depths (`data-z`); scroll dollies the world's `translateZ` forward (`FLY_DOLLY`) so the camera sweeps past them one by one.
- Perspective lives on `.fly-viewport` (`PERSPECTIVE`, must match the CSS). Because each photo is off-centre (`data-x`/`data-y` lanes), perspective makes it slide toward a screen edge and swell as it nears — the "flying past" feel. Each photo's opacity is driven per-frame by `flyOpacity(screenZ)` (`screenZ = worldZ + its own z`): it fades in from the distance and fades out **before** reaching the lens (`FADE_OUT_GONE` < `PERSPECTIVE`), avoiding the perspective singularity, then the scene clears into About.
- Base transforms (lane, depth, `data-rot` tilt) are set through **`gsap.set`** in `place()` — never CSS `transform` — so GSAP's transform cache owns them. Lane offsets scale by `min(1, vw/1440)` so framing holds on mobile; `place()` re-runs on resize and `refreshInit`.
- `refreshPriority: 0` here vs `1` on the dive: the dive is higher on the page and **must** refresh first so its pin-spacer exists before this section measures its start — otherwise this pins mid-dive.

### Other

- The fixed nav uses `mix-blend-mode: difference` so it self-inverts against the white paper and the black void without any scroll-state class.
- Starfield: stars live in 3D and stream outward as depth decreases (flying-forward feel), ~16% drawn as soft bokeh, each split into offset R/G/B dots for chromatic fringing that grows toward the edges. The dive feeds a `driftBoost` for a speed surge at punch-through.
- `prefers-reduced-motion` skips Lenis, the pins, and the dive; stars, arrival copy, and the void/gallery images are shown statically.

## Assets

- `assets/logo.png` — black-on-transparent wordmark, 2132×903 (`LOGO_RATIO` in main.js depends on these dimensions). Extracted from `JUNTO 21.svg`, which is not real vector art — just an SVG wrapper around this same base64 PNG.
- `assets/mark.png` — hand-drawn asterisk mark; shown inverted via CSS `filter`. Top-left home button (scrolls to top).
- `assets/void/image1.png`, `image 2.png` (note the space → URL-encode as `image%202.png` in `src`), `image3.png`, `image4.png` — the dinner polaroids (they already have white polaroid borders + handwritten captions baked in). Used both behind the wordmark and in the gallery fly-through. ~1 MB each; not yet compressed.
- `assets/void/image5.png` — a **placeholder** (generated, not a real photo) filling the 5th fly-through slot. Overwrite this file with a real dinner photo (~939×791, polaroid-style) to replace it; no code change needed.
- `Instrument_Serif/InstrumentSerif-Regular.ttf` + `-Italic.ttf` — the single typeface for the whole site (`--font`). It ships only a 400 weight, so **type hierarchy is built from size and italics, never bold** — `font-synthesis: none` on `body` stops the browser faking a heavier weight. (`assets/fonts/LinotypeUnivers-BasicRegular.otf` is the old body face, now unused.)
- Root-level PNGs (`junto 21 Website Draft.png`, `reference_scroll_showcase_*.png`) are design references, not site assets.

## Content placeholders

The "Apply for a Seat" button in `#join` has `href="#"` — the application form URL (e.g. Typeform) still needs to be supplied.
