  const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const smoothstep = (e0: number, e1: number, x: number) => {
    const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a || 1e-6), 0, 1);
  const easeInOutCubic = (t: number) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  /* 2D Signed Distance Field primitives (public-domain Inigo Quilez math) */
  function sdCircle(px: number, py: number, cx: number, cy: number, r: number) {
    const dx = px - cx;
    const dy = py - cy;
    return Math.hypot(dx, dy) - r;
  }

  function sdRoundBox(px: number, py: number, cx: number, cy: number, hw: number, hh: number, r: number) {
    const dx = Math.abs(px - cx) - hw + r;
    const dy = Math.abs(py - cy) - hh + r;
    const ox = dx > 0 ? dx : 0;
    const oy = dy > 0 ? dy : 0;
    const inside = Math.min(Math.max(dx, dy), 0);
    return Math.hypot(ox, oy) + inside - r;
  }

  function sdCapsuleH(px:number, py:number, cx:number, cy:number, halfSpan:number, r:number) {
    const ax = clamp(px - cx, -halfSpan, halfSpan);
    return Math.hypot(px - cx - ax, py - cy) - r;
  }

  function smin(a: number, b: number, k: number) {
    if (k <= 0.001) return Math.min(a, b);
    const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
    return b * (1 - h) + a * h - k * h * (1 - h);
  }

