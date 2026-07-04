/* ————— Junto 21 — scroll-through-the-logo ————— */

gsap.registerPlugin(ScrollTrigger);

const LOGO_RATIO = 903 / 2132; // logo.png height / width

/* Point inside the black of the "2" that the camera dives into,
   as a fraction of the logo image. Tune to move the zoom target. */
const DIVE_X = 0.502;
const DIVE_Y = 0.66;

const overlay = document.getElementById("overlay");
const glow = document.getElementById("overlayGlow");
const diveStage = document.getElementById("diveStage");
const voidImages = document.getElementById("voidImages");
const diveDisp = document.getElementById("diveDisp");
const diveR = document.getElementById("diveR");
const diveB = document.getElementById("diveB");
const logoImg = new Image();
logoImg.src = "assets/logo.png";

const maskCanvas = document.createElement("canvas");

/* Lay out the logo cutout. The mask is drawn on a canvas at viewport size:
   solid white (paper visible) with the wordmark punched out (holes into the
   void). The glow, void-image field and dive origin share the same geometry. */
function layout() {
  if (!logoImg.naturalWidth) return;

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const logoW = Math.min(vw * 0.72, 1180);
  const logoH = logoW * LOGO_RATIO;
  const x = (vw - logoW) / 2;
  const y = (vh - logoH) * 0.44; // optically centered, like the draft

  // Oversample the mask so letter edges stay sharp deep into the zoom
  const res = 3;
  maskCanvas.width = vw * res;
  maskCanvas.height = vh * res;
  const mctx = maskCanvas.getContext("2d");
  mctx.setTransform(res, 0, 0, res, 0, 0);
  mctx.fillStyle = "#fff";
  mctx.fillRect(0, 0, vw, vh);
  mctx.globalCompositeOperation = "destination-out";
  mctx.drawImage(logoImg, x, y, logoW, logoH);

  const maskUrl = `url(${maskCanvas.toDataURL()})`;
  overlay.style.webkitMaskImage = maskUrl;
  overlay.style.maskImage = maskUrl;

  glow.style.left = `${x}px`;
  glow.style.top = `${y}px`;
  glow.style.width = `${logoW}px`;
  glow.style.height = `${logoH}px`;

  // Overlay and void images both dive toward the heart of the "2"
  const origin = `${x + logoW * DIVE_X}px ${y + logoH * DIVE_Y}px`;
  gsap.set(overlay, { transformOrigin: origin });
  gsap.set(voidImages, { transformOrigin: origin });
}

/* ————— Starfield: drifting through space ————— */
/* Stars live in 3D. Each frame their depth (z) decreases, so they stream
   outward from the centre and grow — the feeling of flying forward. Near
   ones are drawn as soft bokeh; every star is split into R/G/B and offset
   toward the edges for chromatic fringing. */

const canvas = document.getElementById("stars");
const ctx = canvas.getContext("2d");
let stars = [];
let cw = 0;
let ch = 0;
let driftBoost = 0; // ramped up during the dive by ScrollTrigger

function newStar(atFront) {
  return {
    // position on a plane, in units where the screen half-width ~ 1
    ax: (Math.random() - 0.5) * 2.4,
    ay: (Math.random() - 0.5) * 2.4,
    z: atFront ? Math.random() : 0.6 + Math.random() * 0.6, // depth 0..~1.2
    size: 0.6 + Math.random() * 1.6,
    bokeh: Math.random() < 0.16,
    twk: Math.random() * Math.PI * 2,
    spd: 0.3 + Math.random() * 0.8,
  };
}

function seedStars() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cw = window.innerWidth;
  ch = window.innerHeight;
  canvas.width = cw * dpr;
  canvas.height = ch * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const count = Math.round((cw * ch) / 5200);
  stars = Array.from({ length: count }, () => newStar(true));
}

function drawStars(t) {
  ctx.clearRect(0, 0, cw, ch);
  ctx.globalCompositeOperation = "lighter";

  const cx = cw / 2;
  const cy = ch / 2;
  const spread = Math.min(cw, ch) * 0.62;
  const drift = 0.0012 + driftBoost * 0.02;

  for (const s of stars) {
    s.z -= drift * s.spd;
    if (s.z <= 0.03) Object.assign(s, newStar(false)); // recycle at the back

    const k = 1 / s.z;
    const px = cx + s.ax * spread * k;
    const py = cy + s.ay * spread * k;

    // cull off-screen (with margin for the colour split)
    if (px < -40 || px > cw + 40 || py < -40 || py > ch + 40) continue;

    const r = s.size * k * (s.bokeh ? 2.6 : 0.9);
    // fade in from the distance, fade out as it rushes past the camera
    const depthFade = Math.min(1, (1.05 - s.z) * 1.4) * Math.min(1, s.z * 2.2);
    const twinkle = 0.75 + Math.sin(t * 0.001 * s.spd + s.twk) * 0.25;
    const a = Math.max(0, depthFade) * twinkle;
    if (a < 0.02) continue;

    // chromatic aberration grows toward the edges and as stars near us
    const edge = Math.hypot(px - cx, py - cy) / (Math.max(cw, ch) * 0.5);
    const ca = (0.6 + edge * 2.4) * (0.6 + (1 - s.z) * 1.6);

    drawDot(px - ca, py, r, `rgba(255,80,80,${a})`);
    drawDot(px, py, r, `rgba(120,255,140,${a})`);
    drawDot(px + ca, py, r, `rgba(90,120,255,${a})`);
  }

  ctx.globalCompositeOperation = "source-over";
  requestAnimationFrame(drawStars);
}

function drawDot(x, y, r, color) {
  if (r > 2.2) {
    // soft bokeh disc
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = color;
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

seedStars();
window.addEventListener("resize", seedStars);
requestAnimationFrame(drawStars);

/* ————— Smooth scroll (Lenis) driving ScrollTrigger ————— */

const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let lenis = null;

if (window.Lenis && !prefersReduced) {
  lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1.1 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* ————— The dive ————— */

function setWarp(on) {
  diveStage.classList.toggle("is-warping", on);
}

/* The dinner photos get their own pinned section that locks as you reach
   it, then releases — same pin pattern as the dive. */
function initGallery() {
  // Rotations live in GSAP (not CSS) so the reveal tween can share the same
  // transform instead of fighting a CSS rotate.
  gsap.utils.toArray(".polaroid").forEach((el) => {
    gsap.set(el, { rotation: parseFloat(el.dataset.rot) || 0 });
  });
  if (prefersReduced) return;

  const gtl = gsap.timeline({
    scrollTrigger: {
      trigger: "#gallery",
      start: "top top",
      end: "+=150%", // holds the photos in place for a beat
      scrub: 0.8,
      pin: true,
      anticipatePin: 1,
    },
  });

  // polaroids rise and settle in as you scroll in; the pin then holds them
  gtl.from(".polaroid", {
    opacity: 0,
    y: 100,
    scale: 0.9,
    stagger: 0.16,
    duration: 0.5,
    ease: "power2.out",
  }, 0.05);
}

function initDive() {
  layout();
  ScrollTrigger.addEventListener("refreshInit", layout);
  initGallery();

  if (prefersReduced) {
    gsap.set("#voidImages", { opacity: 1 });
    gsap.set("#stars", { opacity: 1 });
    gsap.set("#through", { opacity: 1 });
    return;
  }

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: "#zoom",
      start: "top top",
      end: "+=300%", // long and deliberate
      scrub: 0.9,
      pin: true,
      anticipatePin: 1,
      snap: {
        snapTo: [0, 1],        // settle on the hero, or fully through — not mid-dive
        duration: { min: 0.2, max: 0.6 },
        delay: 0.08,
        ease: "power1.inOut",
      },
      onToggle: (self) => setWarp(self.isActive),
      onUpdate: (self) => {
        // feed the dive into the starfield's forward speed
        driftBoost = Math.sin(self.progress * Math.PI);
      },
    },
  });

  tl
    // paper-side copy slips away first
    .to("#heroCopy", { opacity: 0, y: 40, duration: 0.12, ease: "none" }, 0)
    // ink glow dissolves so it doesn't haze the dive
    .to(glow, { opacity: 0, duration: 0.25, ease: "none" }, 0.08)
    // images already sit behind the paper at load; ease toward them, then
    // let them dissolve as we punch through into the arrival
    .to(voidImages, { scale: 3.6, duration: 1, ease: "power2.in" }, 0)
    .to(voidImages, { opacity: 0, duration: 0.18, ease: "none" }, 0.8)
    // the dive: accelerate into the black of the wordmark
    .to(overlay, { scale: 42, duration: 1, ease: "power2.in" }, 0)
    // warp swells then relaxes as we punch through
    .fromTo(diveDisp, { attr: { scale: 0 } },
      { attr: { scale: 40 }, duration: 0.6, ease: "power1.in" }, 0.06)
    .to(diveDisp, { attr: { scale: 8 }, duration: 0.34, ease: "none" }, 0.7)
    // chromatic aberration pulls the channels hard apart mid-dive
    .fromTo(diveR, { attr: { dx: 0, dy: 0 } },
      { attr: { dx: 9, dy: 2 }, duration: 0.7, ease: "power1.in" }, 0.06)
    .fromTo(diveB, { attr: { dx: 0, dy: 0 } },
      { attr: { dx: -9, dy: -2 }, duration: 0.7, ease: "power1.in" }, 0.06)
    // stars emerge as the void opens up
    .to("#stars", { opacity: 1, duration: 0.5, ease: "none" }, 0.3)
    // dissolve the last slivers of paper at the edges
    .to(overlay, { opacity: 0, duration: 0.14, ease: "none" }, 0.84)
    // arrival copy
    .fromTo(
      "#through",
      { opacity: 0, scale: 0.92 },
      { opacity: 1, scale: 1, duration: 0.25, ease: "power1.out" },
      0.78
    );

  ScrollTrigger.refresh();
}

window.addEventListener("resize", () => {
  layout();
  ScrollTrigger.refresh();
});

logoImg.decode().then(initDive).catch(() => {
  logoImg.onload = initDive;
});

/* ————— Home mark: restart the site ————— */

document.getElementById("homeMark").addEventListener("click", () => {
  if (lenis) lenis.scrollTo(0, { duration: 1.2 });
  else window.scrollTo({ top: 0, behavior: "smooth" });
});

/* ————— Nav links: glide to each section (through Lenis) ————— */

document.querySelectorAll(".nav__links a").forEach((link) => {
  link.addEventListener("click", (e) => {
    const id = link.getAttribute("href");
    if (!id || !id.startsWith("#")) return;
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(target, { duration: 1.4 });
    else target.scrollIntoView({ behavior: "smooth" });
  });
});
