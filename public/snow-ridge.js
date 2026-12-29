/**
 * UT ART — Hero Snow Ridge Climbing Engine
 * Drives climber position along the 2560x1440 ridge path, sky/starfield/snow atmosphere,
 * continuous text inversion, and synchronized scroll / drag / click / keyboard controls.
 */
(function initSnowRidgeHero() {
  const PHOTO_W = 2560;
  const PHOTO_H = 1440;

  const PATH = [
    [180, 1040], [204, 1042], [228, 1046], [252, 1043], [276, 1024], [300, 1012],
    [324, 1004], [348, 1002], [372, 1001], [396, 996], [420, 978], [444, 957],
    [468, 944], [492, 935], [516, 927], [540, 933], [564, 933], [588, 924],
    [612, 915], [636, 910], [660, 916], [684, 903], [708, 895], [732, 888],
    [756, 872], [780, 865], [804, 857], [828, 864], [852, 871], [876, 864],
    [900, 857], [924, 850], [948, 841], [972, 825], [996, 802], [1020, 790],
    [1044, 785], [1068, 796], [1092, 801], [1116, 803], [1140, 793], [1164, 786],
    [1188, 786], [1212, 777], [1236, 765], [1260, 763], [1284, 760], [1308, 749],
    [1332, 748], [1356, 747], [1380, 744], [1404, 740], [1428, 735], [1452, 723],
    [1476, 709], [1500, 696], [1524, 679], [1548, 661], [1572, 664], [1596, 662],
    [1620, 661], [1644, 654], [1668, 651], [1692, 651], [1716, 633], [1740, 625],
    [1764, 625], [1788, 633], [1812, 638], [1836, 627], [1860, 624], [1884, 592],
    [1908, 580], [1932, 554], [1956, 521], [1980, 507], [2004, 486],
  ];

  const X0 = PATH[0][0]; // 180
  const Y0 = PATH[0][1]; // 1040
  const X1 = PATH[PATH.length - 1][0]; // 2004
  const Y1 = PATH[PATH.length - 1][1]; // 486

  const heroSection = document.getElementById('heroSection');
  const heroSticky = document.getElementById('heroSticky');
  const siteHeader = document.getElementById('siteHeader');
  const skyNight = document.getElementById('heroSkyNight');
  const starsCanvas = document.getElementById('heroStarsCanvas');
  const snowCanvas = document.getElementById('heroSnowCanvas');
  const ridgeWorld = document.getElementById('ridgeWorld');
  const ridgePhoto = document.getElementById('ridgePhoto');
  const ridgeColdTint = document.getElementById('ridgeColdTint');
  const ridgeRouteSvg = document.getElementById('ridgeRouteSvg');
  const ridgeHitArea = document.getElementById('ridgeHitArea');
  const ridgePathDashed = document.getElementById('ridgePathDashed');
  const ridgePathWalked = document.getElementById('ridgePathWalked');
  const ridgeCampHalo = document.getElementById('ridgeCampHalo');
  const ridgeCampDot = document.getElementById('ridgeCampDot');
  const climberBtn = document.getElementById('heroClimber');

  if (!heroSection || !heroSticky || !climberBtn) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reducedMotion = reducedMotionQuery.matches;

  const rootStyle = document.documentElement.style;
  const starsCtx = starsCanvas ? starsCanvas.getContext('2d') : null;
  const snowCtx = snowCanvas ? snowCanvas.getContext('2d') : null;

  const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (edge0, edge1, x) => {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  function mixRgba(c1, c2, t) {
    const r = Math.round(lerp(c1[0], c2[0], t));
    const g = Math.round(lerp(c1[1], c2[1], t));
    const b = Math.round(lerp(c1[2], c2[2], t));
    const a = lerp(c1[3], c2[3], t);
    return a >= 0.999 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
  }

  /* ========================================================================
     RIDGE GEOMETRY & PROJECTION
     ======================================================================== */
  function pointAt(progress) {
    const q = clamp(progress, 0, 1);
    const x = X0 + (X1 - X0) * q;
    let i = 0;
    while (i < PATH.length && PATH[i][0] < x) i++;
    if (i === 0) return { x: PATH[0][0], y: PATH[0][1], idx: 0 };
    if (i >= PATH.length) return { x: X1, y: Y1, idx: PATH.length - 1 };
    const [xA, yA] = PATH[i - 1];
    const [xB, yB] = PATH[i];
    const ratio = xB === xA ? 0 : (x - xA) / (xB - xA);
    return { x, y: yA + (yB - yA) * ratio, idx: i };
  }

  function buildFullPathD() {
    let d = `M ${PATH[0][0]} ${PATH[0][1]}`;
    for (let i = 1; i < PATH.length; i++) {
      d += ` L ${PATH[i][0]} ${PATH[i][1]}`;
    }
    return d;
  }

  function buildWalkedPathD(pt) {
    let d = `M ${PATH[0][0]} ${PATH[0][1]}`;
    for (let i = 1; i < PATH.length; i++) {
      if (PATH[i][0] < pt.x) {
        d += ` L ${PATH[i][0]} ${PATH[i][1]}`;
      } else {
        break;
      }
    }
    d += ` L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
    return d;
  }

  function buildHitPolygonPoints() {
    const pts = [[0, 995]];
    for (let i = 0; i < PATH.length; i++) {
      pts.push([PATH[i][0], Math.max(0, PATH[i][1] - 26)]);
    }
    pts.push([2060, 502], [2200, 622], [2380, 745], [PHOTO_W, 800], [PHOTO_W, PHOTO_H], [0, PHOTO_H]);
    return pts.map((p) => `${p[0]},${p[1]}`).join(' ');
  }

  if (ridgePathDashed) ridgePathDashed.setAttribute('d', buildFullPathD());
  if (ridgeHitArea) ridgeHitArea.setAttribute('points', buildHitPolygonPoints());

  let stageW = 1440;
  let stageH = 900;
  let proj = {
    s: 0.625,
    ox: 0,
    oy: 0,
    pxMin: 0.5,
    pxMax: 0.5,
    screenX0: 100,
    screenX1: 1200,
  };

  function computeProjection(progress) {
    const w = stageW;
    const h = stageH;
    // Exact original scree.html cover scale (overall mountain height unchanged)
    const s = Math.max(w / PHOTO_W, h / PHOTO_H);

    // Shift original scree.html ridge position cleanly downward while keeping full alpine body & depth
    const oyBase = (h - PHOTO_H * s) / 2;
    const shiftFrac = w <= 768 ? 0.17 : 0.145;
    const oy = oyBase + shiftFrac * h;

    const excessX = w - PHOTO_W * s; // <= 0
    let pxMin = 0.5;
    let pxMax = 0.5;
    if (excessX < -1) {
      // Narrower than 16:9: check if entire camp->summit fits statically, else pan px smoothly with q
      const fullPathPx = (X1 - X0) * s;
      if (fullPathPx <= w - 64) {
        const desiredOx = clamp((w - fullPathPx) / 2 - X0 * s, excessX, 0);
        const fixedPx = clamp(desiredOx / excessX, 0, 1);
        pxMin = fixedPx;
        pxMax = fixedPx;
      } else {
        pxMin = clamp((0.16 * w - X0 * s) / excessX, 0, 1);
        pxMax = clamp((0.78 * w - X1 * s) / excessX, 0, 1);
        if (pxMax < pxMin) {
          const mid = (pxMin + pxMax) * 0.5;
          pxMin = mid;
          pxMax = mid;
        }
      }
    }

    const px = lerp(pxMin, pxMax, clamp(progress, 0, 1));
    const ox = excessX * px;
    const screenX0 = excessX * pxMin + X0 * s;
    const screenX1 = excessX * pxMax + X1 * s;

    proj = { s, ox, oy, pxMin, pxMax, screenX0, screenX1 };
    return proj;
  }

  /* ========================================================================
     STARFIELD + MILKY WAY + SHOOTING STARS (680 stars, 9 nebula glows)
     ======================================================================== */
  function createRng(seed) {
    let s = seed >>> 0;
    return function rand() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  const rand = createRng(20261229);
  const STAR_COUNT = 680;
  const MILKY_WAY_STARS = 260;
  const stars = [];
  const starColors = [
    [255, 249, 238],
    [224, 240, 255],
    [232, 246, 238],
    [255, 238, 214],
  ];

  for (let i = 0; i < STAR_COUNT; i++) {
    let xFrac;
    let yFrac;
    if (i < MILKY_WAY_STARS) {
      // Diagonal Milky Way band from lower-left sky rising toward upper-right
      const u = rand();
      const spread = (rand() + rand() + rand() - 1.5) * 0.125;
      xFrac = clamp(u + spread * 0.55, 0.005, 0.995);
      yFrac = clamp(0.68 - u * 0.62 + spread, 0.005, 0.92);
    } else {
      // Sky stars biased denser near the top
      xFrac = rand();
      yFrac = Math.pow(rand(), 1.55) * 0.88;
    }

    const isBright = rand() < 0.09;
    const radius = isBright ? 1.45 + rand() * 0.95 : 0.45 + rand() * 0.85;
    const color = starColors[Math.floor(rand() * starColors.length)];
    stars.push({
      xFrac,
      yFrac,
      radius,
      isBright,
      isFaint: i % 3 === 0,
      baseAlpha: isBright ? 0.68 + rand() * 0.32 : 0.28 + rand() * 0.52,
      twinkleSpeed: 0.7 + rand() * 2.1,
      twinklePhase: rand() * Math.PI * 2,
      color,
    });
  }

  // 9 radial gradient nodes along the diagonal Milky Way band
  const milkyWayNodes = Array.from({ length: 9 }, (_, idx) => {
    const u = idx / 8;
    return {
      xFrac: 0.06 + u * 0.88 + (rand() - 0.5) * 0.04,
      yFrac: 0.64 - u * 0.54 + (rand() - 0.5) * 0.05,
      rFrac: 0.15 + (idx % 3) * 0.045,
      alpha: 0.075 + (1 - Math.abs(u - 0.5) * 1.4) * 0.055,
    };
  });

  let meteor = null;
  let nextMeteorAt = performance.now() + 6000 + Math.random() * 7000;

  function spawnMeteor(now) {
    const startX = stageW * (0.44 + Math.random() * 0.48);
    const startY = stageH * (0.04 + Math.random() * 0.28);
    const dist = Math.min(stageW, stageH) * (0.28 + Math.random() * 0.18);
    const angle = (146 + (Math.random() - 0.5) * 14) * (Math.PI / 180); // streaking down-left
    meteor = {
      startAt: now,
      duration: 900,
      x0: startX,
      y0: startY,
      dx: Math.cos(angle) * dist,
      dy: Math.sin(angle) * dist,
    };
  }

  function drawStars(now, k) {
    if (!starsCtx || !starsCanvas) return;
    starsCtx.clearRect(0, 0, stageW, stageH);
    if (k <= 0.015) return;

    // 9 radial gradients for diagonal Milky Way glow
    const mwIntensity = smoothstep(0.22, 1, k);
    if (mwIntensity > 0.005) {
      const refDim = Math.max(stageW, stageH);
      for (let i = 0; i < milkyWayNodes.length; i++) {
        const node = milkyWayNodes[i];
        const cx = node.xFrac * stageW;
        const cy = node.yFrac * stageH;
        const r = node.rFrac * refDim;
        const grad = starsCtx.createRadialGradient(cx, cy, 0, cx, cy, r);
        const a = node.alpha * mwIntensity;
        grad.addColorStop(0, `rgba(176, 214, 204, ${a.toFixed(4)})`);
        grad.addColorStop(0.5, `rgba(130, 174, 166, ${(a * 0.42).toFixed(4)})`);
        grad.addColorStop(1, 'rgba(130, 174, 166, 0)');
        starsCtx.fillStyle = grad;
        starsCtx.beginPath();
        starsCtx.arc(cx, cy, r, 0, Math.PI * 2);
        starsCtx.fill();
      }
    }

    const tSec = now * 0.001;
    const primaryVis = smoothstep(0.04, 0.92, k);
    const faintVis = k < 0.3 ? 0 : smoothstep(0.3, 0.98, k);

    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      if (st.isFaint && k < 0.3) continue;

      const vis = st.isFaint ? faintVis : primaryVis;
      if (vis <= 0.005) continue;

      const twinkle = reducedMotion
        ? 0.88
        : 0.66 + 0.34 * Math.sin(tSec * st.twinkleSpeed + st.twinklePhase);
      const alpha = st.baseAlpha * vis * twinkle;
      if (alpha <= 0.01) continue;

      const x = st.xFrac * stageW;
      const y = st.yFrac * stageH;
      const [r, g, b] = st.color;

      if (st.isBright) {
        const haloR = st.radius * 3.4;
        const halo = starsCtx.createRadialGradient(x, y, 0, x, y, haloR);
        halo.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.45).toFixed(3)})`);
        halo.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        starsCtx.fillStyle = halo;
        starsCtx.beginPath();
        starsCtx.arc(x, y, haloR, 0, Math.PI * 2);
        starsCtx.fill();
      }

      starsCtx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      starsCtx.beginPath();
      starsCtx.arc(x, y, st.radius, 0, Math.PI * 2);
      starsCtx.fill();
    }

    // Occasional shooting star (every 6-13s, 900ms down-left streak)
    if (!reducedMotion && k > 0.38) {
      if (!meteor && now >= nextMeteorAt) {
        spawnMeteor(now);
      }
      if (meteor) {
        const elapsed = now - meteor.startAt;
        if (elapsed >= meteor.duration) {
          meteor = null;
          nextMeteorAt = now + 6000 + Math.random() * 7000;
        } else {
          const p = elapsed / meteor.duration;
          const headP = easeOutCubic(p);
          const tailP = Math.max(0, headP - 0.28);
          const fade = Math.sin(p * Math.PI) * smoothstep(0.38, 0.72, k);
          const hx = meteor.x0 + meteor.dx * headP;
          const hy = meteor.y0 + meteor.dy * headP;
          const tx = meteor.x0 + meteor.dx * tailP;
          const ty = meteor.y0 + meteor.dy * tailP;

          const grad = starsCtx.createLinearGradient(hx, hy, tx, ty);
          grad.addColorStop(0, `rgba(255, 252, 245, ${(fade * 0.95).toFixed(3)})`);
          grad.addColorStop(0.35, `rgba(216, 240, 234, ${(fade * 0.55).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(216, 240, 234, 0)');

          starsCtx.save();
          starsCtx.strokeStyle = grad;
          starsCtx.lineWidth = 1.75;
          starsCtx.lineCap = 'round';
          starsCtx.beginPath();
          starsCtx.moveTo(hx, hy);
          starsCtx.lineTo(tx, ty);
          starsCtx.stroke();

          starsCtx.fillStyle = `rgba(255, 253, 248, ${fade.toFixed(3)})`;
          starsCtx.beginPath();
          starsCtx.arc(hx, hy, 1.9, 0, Math.PI * 2);
          starsCtx.fill();
          starsCtx.restore();
        }
      }
    }
  }

  /* ========================================================================
     WIND-DRIVEN SNOW CANVAS (320 flakes with 3D z-depth parallax, scree.html style)
     ======================================================================== */
  const SNOW_MAX = 320;
  const flakes = Array.from({ length: SNOW_MAX }, () => ({
    x: Math.random(),
    y: Math.random(),
    z: 0.3 + Math.random() * 0.7,
  }));

  function updateAndDrawSnow(dtSec, now, k) {
    if (!snowCtx || !snowCanvas) return;
    snowCtx.clearRect(0, 0, stageW, stageH);
    if (reducedMotion) return;

    const count = Math.floor(30 + k * 290);
    const speed = 1.2 + k * 11; // px per 60fps frame
    const frameScale = Math.min(dtSec * 60, 2.5);
    const snowTone = k < 0.42 ? 'rgba(218, 228, 224, 0.85)' : 'rgba(247, 247, 245, 0.85)';
    const visScale = lerp(0.55, 1, k);

    snowCtx.strokeStyle = snowTone;
    snowCtx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const f = flakes[i];
      f.x -= ((speed * f.z) / stageW) * 1.55 * frameScale;
      f.y += (((0.6 + k * 2.2) * f.z) / stageH) * 1.55 * frameScale;
      if (f.x < -0.02) f.x += 1.04;
      if (f.y > 1.02) {
        f.y -= 1.04;
        f.x = Math.random();
      }

      const len = 1 + speed * f.z * 1.35;
      const x = f.x * stageW;
      const y = f.y * stageH;

      snowCtx.globalAlpha = (0.22 + 0.56 * f.z) * visScale;
      snowCtx.lineWidth = 0.85 + 1.35 * f.z;
      snowCtx.beginPath();
      snowCtx.moveTo(x, y);
      snowCtx.lineTo(x + len, y - len * 0.34);
      snowCtx.stroke();
    }
    snowCtx.globalAlpha = 1;
  }

  /* ========================================================================
     ENVIRONMENT COUPLING (Sky, Ridge Filter/Tint, Continuous Text Inversion)
     ======================================================================== */
  const COL_INK_DAY = [24, 26, 24, 1];
  const COL_INK_NIGHT = [246, 244, 239, 1];
  const COL_SUB_DAY = [46, 48, 44, 1];
  const COL_SUB_NIGHT = [214, 226, 219, 1];
  const COL_CODE_BG_DAY = [24, 26, 24, 0.075];
  const COL_CODE_BG_NIGHT = [246, 244, 239, 0.14];
  const COL_CODE_BD_DAY = [24, 26, 24, 0.11];
  const COL_CODE_BD_NIGHT = [246, 244, 239, 0.22];

  const COL_BTN_P_BG_DAY = [24, 26, 24, 1];
  const COL_BTN_P_BG_NIGHT = [246, 244, 239, 1];
  const COL_BTN_P_FG_DAY = [248, 247, 243, 1];
  const COL_BTN_P_FG_NIGHT = [20, 29, 23, 1];

  const COL_BTN_O_BG_DAY = [255, 255, 255, 0.78];
  const COL_BTN_O_BG_NIGHT = [12, 22, 17, 0.5];
  const COL_BTN_O_FG_DAY = [24, 26, 24, 1];
  const COL_BTN_O_FG_NIGHT = [246, 244, 239, 1];
  const COL_BTN_O_BD_DAY = [204, 199, 188, 1];
  const COL_BTN_O_BD_NIGHT = [246, 244, 239, 0.36];

  function applyEnvironment(k) {
    // 1. Two-layer sky blend: morning mist base + deep forest night overlay
    if (skyNight) {
      skyNight.style.opacity = Math.min(1, Math.pow(k, 0.8) * 1.04).toFixed(4);
    }

    // 2. Ridge photo filter & deep-green cold overlay
    if (ridgePhoto) {
      const sat = (0.74 - 0.3 * k).toFixed(3);
      const bri = (0.94 - 0.2 * k).toFixed(3);
      ridgePhoto.style.filter = `saturate(${sat}) brightness(${bri}) contrast(1.04)`;
    }
    if (ridgeColdTint) {
      ridgeColdTint.style.opacity = (k * 0.26).toFixed(4);
    }

    // 3. Marquee subtle night dimming via CSS variable
    heroSticky.style.setProperty('--climb-k', k.toFixed(4));

    // 4. Continuous text & button inversion around climb midpoint
    const inv = smoothstep(0.32, 0.62, k);
    rootStyle.setProperty('--hero-ink-primary', mixRgba(COL_INK_DAY, COL_INK_NIGHT, inv));
    rootStyle.setProperty('--hero-ink-secondary', mixRgba(COL_SUB_DAY, COL_SUB_NIGHT, inv));
    rootStyle.setProperty('--hero-code-bg', mixRgba(COL_CODE_BG_DAY, COL_CODE_BG_NIGHT, inv));
    rootStyle.setProperty('--hero-code-border', mixRgba(COL_CODE_BD_DAY, COL_CODE_BD_NIGHT, inv));

    const pBg = mixRgba(COL_BTN_P_BG_DAY, COL_BTN_P_BG_NIGHT, inv);
    rootStyle.setProperty('--hero-btn-primary-bg', pBg);
    rootStyle.setProperty('--hero-btn-primary-border', pBg);
    rootStyle.setProperty('--hero-btn-primary-fg', mixRgba(COL_BTN_P_FG_DAY, COL_BTN_P_FG_NIGHT, inv));

    rootStyle.setProperty('--hero-btn-outline-bg', mixRgba(COL_BTN_O_BG_DAY, COL_BTN_O_BG_NIGHT, inv));
    rootStyle.setProperty('--hero-btn-outline-fg', mixRgba(COL_BTN_O_FG_DAY, COL_BTN_O_FG_NIGHT, inv));
    rootStyle.setProperty('--hero-btn-outline-border', mixRgba(COL_BTN_O_BD_DAY, COL_BTN_O_BD_NIGHT, inv));
  }

  /* ========================================================================
     STATE & RENDERING
     ======================================================================== */
  let q = reducedMotion ? 1 : 0;
  let k = reducedMotion ? 1 : 0;
  let hasInteracted = reducedMotion;
  let demoActive = false;
  let demoStartAt = 0;
  const DEMO_TARGET_Q = 0.3;
  const DEMO_DURATION_MS = 2600;

  let clickTween = null; // { startAt, duration, fromQ, toQ }
  let scrollCatchupTarget = null;
  let isDragging = false;
  let dragGrabOffsetX = 0;
  let isSyncingScroll = false;
  let syncScrollTimer = null;

  const keysHeld = { left: false, right: false };
  const KEY_SPEED = 0.27; // q per second

  let heroVisible = true;
  let rafId = null;
  let lastFrameAt = performance.now();

  function markInteracted() {
    hasInteracted = true;
  }

  function cancelAutoMotion() {
    demoActive = false;
    clickTween = null;
    scrollCatchupTarget = null;
  }

  function getRunwayMetrics() {
    const top = heroSection.offsetTop;
    const travel = Math.max(0, heroSection.offsetHeight - heroSticky.offsetHeight);
    return { top, travel };
  }

  function syncScrollToQ(progress) {
    if (reducedMotion) return;
    const { top, travel } = getRunwayMetrics();
    if (travel <= 0) return;
    const targetY = Math.round(top + clamp(progress, 0, 1) * travel);
    if (Math.abs(window.scrollY - targetY) < 1) return;

    isSyncingScroll = true;
    clearTimeout(syncScrollTimer);
    window.scrollTo({ top: targetY, behavior: 'instant' });
    syncScrollTimer = setTimeout(() => {
      isSyncingScroll = false;
    }, 60);
  }

  function updateHeaderHeroState() {
    if (!siteHeader) return;
    const { top, travel } = getRunwayMetrics();
    const heroBottom = top + heroSection.offsetHeight;
    const sy = window.scrollY;
    const inHero = sy < heroBottom - 70;
    const unpinned = inHero && sy > top + travel + 6;
    siteHeader.classList.toggle('is-in-hero', inHero);
    siteHeader.classList.toggle('is-hero-unpinned', unpinned);
  }

  function renderRidgeAndClimber() {
    const pt = pointAt(q);
    k = clamp((Y0 - pt.y) / (Y0 - Y1), 0, 1);

    const p = computeProjection(q);
    const wPx = PHOTO_W * p.s;
    const hPx = PHOTO_H * p.s;
    const transform = `translate3d(${p.ox.toFixed(2)}px, ${p.oy.toFixed(2)}px, 0)`;

    if (ridgeWorld) {
      ridgeWorld.style.width = `${wPx.toFixed(2)}px`;
      ridgeWorld.style.height = `${hPx.toFixed(2)}px`;
      ridgeWorld.style.transform = transform;
    }

    if (ridgeRouteSvg) {
      ridgeRouteSvg.style.width = `${wPx.toFixed(2)}px`;
      ridgeRouteSvg.style.height = `${hPx.toFixed(2)}px`;
      ridgeRouteSvg.style.transform = transform;
    }

    if (ridgePathWalked) {
      ridgePathWalked.setAttribute('d', buildWalkedPathD(pt));
    }

    if (ridgeCampDot) {
      ridgeCampDot.setAttribute('r', (6.5 / p.s).toFixed(2));
    }
    if (ridgeCampHalo) {
      ridgeCampHalo.setAttribute('r', (13 / p.s).toFixed(2));
    }

    const climberLeft = p.ox + pt.x * p.s;
    const climberTop = p.oy + (pt.y + 4) * p.s;
    const climberW = Math.max(34, Math.round(102 * p.s));

    climberBtn.style.left = `${climberLeft.toFixed(2)}px`;
    climberBtn.style.top = `${climberTop.toFixed(2)}px`;
    climberBtn.style.width = `${climberW}px`;
    climberBtn.setAttribute('aria-valuenow', String(Math.round(q * 100)));

    applyEnvironment(k);
  }

  function resizeCanvases() {
    stageW = heroSticky.clientWidth || window.innerWidth || 1440;
    stageH = heroSticky.clientHeight || window.innerHeight || 900;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    for (const [canvas, ctx] of [
      [starsCanvas, starsCtx],
      [snowCanvas, snowCtx],
    ]) {
      if (!canvas || !ctx) continue;
      canvas.width = Math.round(stageW * dpr);
      canvas.height = Math.round(stageH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    renderRidgeAndClimber();
    updateHeaderHeroState();
    if (reducedMotion) {
      drawStars(performance.now(), k);
    }
  }

  /* ========================================================================
     INTERACTION HANDLERS (Scroll, Drag, Click Ridge, Global Arrow Keys)
     ======================================================================== */
  // 1. Scroll-driven progress
  let lastKnownScrollY = window.scrollY;
  window.addEventListener(
    'scroll',
    () => {
      updateHeaderHeroState();
      if (reducedMotion) return;
      if (isSyncingScroll || isDragging) {
        lastKnownScrollY = window.scrollY;
        return;
      }

      const sy = window.scrollY;
      if (Math.abs(sy - lastKnownScrollY) < 1) return;
      lastKnownScrollY = sy;

      const { top, travel } = getRunwayMetrics();
      if (travel <= 0) return;

      const wasDemo = demoActive;
      demoActive = false;
      clickTween = null;
      markInteracted();

      const scrollQ = clamp((sy - top) / travel, 0, 1);
      if (wasDemo && Math.abs(scrollQ - q) > 0.06) {
        // Brief smooth handoff from intro demo to scroll position
        scrollCatchupTarget = scrollQ;
      } else if (scrollCatchupTarget !== null) {
        scrollCatchupTarget = scrollQ;
      } else {
        q = scrollQ;
        renderRidgeAndClimber();
      }
    },
    { passive: true }
  );

  // 2. Drag climber (horizontal pointer x only, stays locked on ridge)
  climberBtn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();

    cancelAutoMotion();
    markInteracted();

    isDragging = true;
    climberBtn.classList.add('is-dragging');
    try {
      climberBtn.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }

    const stageRect = heroSticky.getBoundingClientRect();
    const pt = pointAt(q);
    const climberScreenX = stageRect.left + proj.ox + pt.x * proj.s;
    dragGrabOffsetX = clamp(e.clientX - climberScreenX, -40, 40);
  });

  climberBtn.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const stageRect = heroSticky.getBoundingClientRect();
    const localX = e.clientX - dragGrabOffsetX - stageRect.left;
    const denom = proj.screenX1 - proj.screenX0;
    const nextQ = denom !== 0 ? clamp((localX - proj.screenX0) / denom, 0, 1) : 0;
    if (Math.abs(nextQ - q) > 0.0002) {
      q = nextQ;
      renderRidgeAndClimber();
    }
  });

  function endDrag(e) {
    if (!isDragging) return;
    isDragging = false;
    climberBtn.classList.remove('is-dragging');
    try {
      if (e && climberBtn.hasPointerCapture(e.pointerId)) {
        climberBtn.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    syncScrollToQ(q);
  }

  climberBtn.addEventListener('pointerup', endDrag);
  climberBtn.addEventListener('pointercancel', endDrag);

  // 3. Click anywhere on the snow ridge -> ~0.9s smooth walk
  if (ridgeHitArea) {
    ridgeHitArea.addEventListener('click', (e) => {
      if (isDragging) return;
      const stageRect = heroSticky.getBoundingClientRect();
      const localX = e.clientX - stageRect.left;
      const photoX = (localX - proj.ox) / proj.s;
      const targetQ = clamp((photoX - X0) / (X1 - X0), 0, 1);

      cancelAutoMotion();
      markInteracted();

      if (reducedMotion) {
        q = targetQ;
        renderRidgeAndClimber();
        return;
      }

      clickTween = {
        startAt: performance.now(),
        duration: 900,
        fromQ: q,
        toQ: targetQ,
      };
      startLoop();
    });
  }

  // 4. Global keyboard ArrowLeft / ArrowRight when Hero is in viewport
  function isHeroActiveForKeys() {
    if (document.body.classList.contains('modal-open')) return false;
    const active = document.activeElement;
    if (
      active &&
      (active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.isContentEditable)
    ) {
      return false;
    }
    const rect = heroSection.getBoundingClientRect();
    return rect.bottom > 100 && rect.top < window.innerHeight;
  }

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') {
      return;
    }
    if (!isHeroActiveForKeys()) return;

    if (e.key === 'Home' || e.key === 'End') {
      if (document.activeElement !== climberBtn) return;
      e.preventDefault();
      cancelAutoMotion();
      markInteracted();
      q = e.key === 'Home' ? 0 : 1;
      renderRidgeAndClimber();
      syncScrollToQ(q);
      return;
    }

    e.preventDefault();
    cancelAutoMotion();
    markInteracted();

    if (e.key === 'ArrowLeft') keysHeld.left = true;
    if (e.key === 'ArrowRight') keysHeld.right = true;

    if (reducedMotion) {
      const step = e.key === 'ArrowRight' ? 0.08 : -0.08;
      q = clamp(q + step, 0, 1);
      renderRidgeAndClimber();
      drawStars(performance.now(), k);
    } else {
      startLoop();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft') keysHeld.left = false;
    if (e.key === 'ArrowRight') keysHeld.right = false;
  });

  window.addEventListener('blur', () => {
    keysHeld.left = false;
    keysHeld.right = false;
  });

  /* ========================================================================
     MAIN ANIMATION LOOP (Gated by IntersectionObserver & visibilitychange)
     ======================================================================== */
  function tick(now) {
    if (!heroVisible || document.hidden || reducedMotion) {
      rafId = null;
      return;
    }

    const dtSec = Math.min((now - lastFrameAt) * 0.001, 0.05);
    lastFrameAt = now;

    let qChanged = false;

    // Intro demo: 0 -> 0.3 over 2.6s
    if (demoActive) {
      const t = clamp((now - demoStartAt) / DEMO_DURATION_MS, 0, 1);
      q = DEMO_TARGET_Q * easeInOutCubic(t);
      qChanged = true;
      if (t >= 1) {
        demoActive = false;
      }
    }

    // Smooth walk on ridge click (~0.9s)
    if (clickTween) {
      const t = clamp((now - clickTween.startAt) / clickTween.duration, 0, 1);
      q = lerp(clickTween.fromQ, clickTween.toQ, easeInOutCubic(t));
      qChanged = true;
      if (t >= 1) {
        clickTween = null;
        syncScrollToQ(q);
      }
    }

    // Brief smooth handoff when scroll interrupts intro demo
    if (scrollCatchupTarget !== null) {
      const diff = scrollCatchupTarget - q;
      if (Math.abs(diff) < 0.003) {
        q = scrollCatchupTarget;
        scrollCatchupTarget = null;
      } else {
        q += diff * Math.min(1, dtSec * 14);
      }
      qChanged = true;
    }

    // Continuous keyboard walking while ArrowLeft / ArrowRight held
    if (!isDragging && (keysHeld.left || keysHeld.right)) {
      const dir = (keysHeld.right ? 1 : 0) - (keysHeld.left ? 1 : 0);
      if (dir !== 0) {
        const nextQ = clamp(q + dir * KEY_SPEED * dtSec, 0, 1);
        if (nextQ !== q) {
          q = nextQ;
          qChanged = true;
          syncScrollToQ(q);
        }
      }
    }

    if (qChanged) {
      renderRidgeAndClimber();
    }

    drawStars(now, k);
    updateAndDrawSnow(dtSec, now, k);

    rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (reducedMotion) return;
    if (rafId === null && heroVisible && !document.hidden) {
      lastFrameAt = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  /* ========================================================================
     BOOTSTRAP & OBSERVERS
     ======================================================================== */
  const io = new IntersectionObserver(
    (entries) => {
      heroVisible = entries[0]?.isIntersecting ?? true;
      if (heroVisible) startLoop();
      else stopLoop();
    },
    { threshold: 0 }
  );
  io.observe(heroSection);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else startLoop();
  });

  window.addEventListener('resize', resizeCanvases, { passive: true });

  // Initialize state based on reducedMotion or current scroll position
  if (reducedMotion) {
    q = 1;
    resizeCanvases();
  } else {
    const { top, travel } = getRunwayMetrics();
    if (window.scrollY > 10 && travel > 0) {
      q = clamp((window.scrollY - top) / travel, 0, 1);
      markInteracted();
    } else {
      q = 0;
      demoActive = true;
      demoStartAt = performance.now();
    }
    resizeCanvases();
    startLoop();
  }
})();
