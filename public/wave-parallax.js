/**
 * UT ART — 4-Layer Impressionist Wave Parallax & Gentle Tide Motion
 * Creates true embedded depth between distant misty waves (bg), tilted MP4 cards (mid),
 * sea-mist veil, and impasto cresting foreground waves (fg).
 */
(function initWaveParallax() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;

  const heroSection = document.getElementById('heroSection');
  const marqueePlane = document.getElementById('marqueePlane');
  const mistLayer = document.getElementById('heroSeaMist');
  const fgLayer = document.getElementById('heroWaveFg');
  if (!heroSection) return;

  let targetMx = 0;
  let targetMy = 0;
  let curMx = 0;
  let curMy = 0;
  let curScroll = 0;
  let rafId = null;
  let heroVisible = true;
  const startTime = performance.now();

  window.addEventListener(
    'pointermove',
    (e) => {
      if (!heroVisible) return;
      const w = window.innerWidth || 1440;
      const h = window.innerHeight || 900;
      targetMx = (e.clientX / w - 0.5) * 2;
      targetMy = (e.clientY / h - 0.5) * 2;
    },
    { passive: true }
  );

  window.addEventListener(
    'pointerleave',
    () => {
      targetMx = 0;
      targetMy = 0;
    },
    { passive: true }
  );

  function tick(now) {
    if (!heroVisible || document.hidden) {
      rafId = null;
      return;
    }

    const t = (now - startTime) * 0.001;
    curMx += (targetMx - curMx) * 0.065;
    curMy += (targetMy - curMy) * 0.065;

    const sy = window.scrollY || 0;
    const heroH = heroSection.offsetHeight || 900;
    const clampedScroll = Math.min(Math.max(sy, 0), heroH * 1.1);
    curScroll += (clampedScroll - curScroll) * 0.14;

    // Subtle organic breathing tide sway (whisper-soft, museum calm)
    const tideX = Math.sin(t * 0.55) * 4.5;
    const tideY = Math.cos(t * 0.72) * 2.5;

    // Layer 2 (Mid): Tilted MP4 marquee cards glide between back & front waves
    if (marqueePlane) {
      const mx = -curMx * 14;
      const my = -curMy * 8 + curScroll * 0.06;
      marqueePlane.style.transform = `translate3d(${mx.toFixed(2)}px, ${my.toFixed(2)}px, 0)`;
    }

    // Layer 3 (Mist): Soft horizon fog drifts gently across card tops
    if (mistLayer) {
      const sx = -curMx * 18 + tideX * 0.8;
      const syOff = -curMy * 6;
      mistLayer.style.transform = `translate3d(${sx.toFixed(2)}px, ${syOff.toFixed(2)}px, 0)`;
    }

    // Layer 4 (Front): Impasto foreground waves move fastest for unmistakable embedded depth
    if (fgLayer) {
      const fx = -curMx * 28 + tideX;
      const fy = -curMy * 14 + tideY - curScroll * 0.12;
      fgLayer.style.transform = `translate3d(${fx.toFixed(2)}px, ${fy.toFixed(2)}px, 0) scale(1.055)`;
    }

    rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (rafId === null && heroVisible && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  const observer = new IntersectionObserver(
    (entries) => {
      heroVisible = entries[0]?.isIntersecting ?? true;
      if (heroVisible) startLoop();
      else stopLoop();
    },
    { threshold: 0 }
  );
  observer.observe(heroSection);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else startLoop();
  });

  startLoop();
})();
