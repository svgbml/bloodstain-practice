'use strict';
// Makes invented patterns: contact transfer, swipe, wipe, cast-off and impact with or without a void. No screen in here.
// Lengths are in cm, y upwards. Directions are in degrees: 0 = to the right, counter-clockwise.
const Pattern = (() => {
  const { RAD, random, norm } = Stain;
  const KINDS = ['contact', 'swipe', 'wipe', 'castoff', 'impact'];
  const FLOOR = 0.17; // the lowest part of the picture is for the scale

  // ---------- objects: closed loops around the middle; a second loop is a hole ----------
  const rect = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  const arc = (x, y, rx, ry, from, to, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = (from + ((to - from) * i) / n) * RAD; return [x + rx * Math.cos(a), y + ry * Math.sin(a)]; });
  const scaled = (pts, w, h) => pts.map(([x, y]) => [x * w, y * h]);
  const cup = (w, h) => { // body with a handle on the right; w is the body only
    const x = w / 2 - w * 0.19, r = h * 0.3, t = Math.min(w, h) * 0.13;
    return [[[-w / 2 - w * 0.19, -h / 2], [x, -h / 2], ...arc(x, 0, w * 0.38, r, -90, 90), [x, h / 2], [-w / 2 - w * 0.19, h / 2]], [[x, -r + t], ...arc(x, 0, w * 0.38 - t, r - t, -90, 90), [x, r - t]]];
  };
  const SHAPES = {
    bottle: (w, h) => [scaled([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.12], [0.43, 0.2], [0.24, 0.29], [0.2, 0.34], [0.2, 0.5], [-0.2, 0.5], [-0.2, 0.34], [-0.24, 0.29], [-0.43, 0.2], [-0.5, 0.12]], w, h)],
    round: (w, h) => [arc(0, 0, w / 2, h / 2, 0, 354, 59)],
    flat: (w, h) => [rect(w, h)],
    cup: (w, h) => cup(w / 1.38, h),
    knife: (w, h) => [scaled([[-0.5, -0.5], [0.3, -0.5], [0.32, -0.12], [0.5, -0.1], [0.5, 0.22], [0.34, 0.36], [-0.05, 0.46], [-0.5, 0.5]], w, h)],
    hammer: (w, h) => [scaled([[-0.13, -0.5], [0.13, -0.5], [0.1, 0.31], [0.3, 0.31], [0.32, 0.28], [0.5, 0.28], [0.5, 0.5], [0.32, 0.5], [0.3, 0.47], [-0.12, 0.47], [-0.5, 0.37], [-0.5, 0.34], [-0.1, 0.31]], w, h)],
    wrench: (w, h) => [scaled([[-0.2, -0.46], [0, -0.5], [0.2, -0.46], [0.24, 0.24], [0.5, 0.33], [0.46, 0.44], [0.3, 0.5], [0.2, 0.48], [0.2, 0.38], [-0.12, 0.35], [-0.2, 0.46], [-0.34, 0.47], [-0.5, 0.38], [-0.46, 0.28], [-0.24, 0.22]], w, h)],
  };
  // Two sizes of every shape, so that the scale is needed. Sizes are ordinary ones, chosen for this tool.
  const OBJECTS = Object.fromEntries([
    ['wine', 'bottle', 7.6, 29, 'big'], ['beer', 'bottle', 6, 20, 'big'], ['plate', 'round', 25, 25, 'big'], ['saucer', 'round', 15, 15, 'big'],
    ['book', 'flat', 17, 24, 'big'], ['paperback', 'flat', 11, 17.5, 'big'], ['jug', 'cup', 19, 21, 'big'], ['mug', 'cup', 11.5, 9.5, 'big'],
    ['kitchenKnife', 'knife', 4, 29, 'small'], ['paringKnife', 'knife', 2.4, 19, 'small'], ['hammer', 'hammer', 12, 29, 'small'], ['smallHammer', 'hammer', 8, 20, 'small'],
    ['wrench', 'wrench', 5.8, 26, 'small'], ['smallWrench', 'wrench', 3.8, 17, 'small'], ['tablet', 'flat', 17, 24, 'small'], ['phone', 'flat', 7.5, 15.5, 'small'],
  ].map(([id, shape, w, h, pool]) => [id, { id, shape, w, h, pool, loops: SHAPES[shape](w, h) }]));

  const place = (pts, { x, y, rot }) => { const c = Math.cos(rot * RAD), s = Math.sin(rot * RAD); return pts.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]); };
  const inside = (loops, x, y) => loops.reduce((odd, pts) => {
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < ((pts[j][0] - pts[i][0]) * (y - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) odd = !odd;
    return odd;
  }, false);
  const shuffled = (rnd, list) => list.map((v) => [rnd(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

  // Four objects to choose from. From level 2 on, two of them have the same shape in another size.
  function choices(rnd, level, pool, real) {
    const all = Object.values(OBJECTS).filter((o) => o.pool === pool), first = real ?? rnd.pick(all), list = [first];
    if (level > 1) list.push(all.find((o) => o.shape === first.shape && o !== first));
    for (const o of shuffled(rnd, all)) if (list.length < 4 && !list.some((p) => p.shape === o.shape)) list.push(o);
    return shuffled(rnd, list).map((o) => o.id);
  }
  // Somewhere in the free part of the picture, with the whole object in it.
  function spot(rnd, object, w, h, rot) {
    const pts = place(object.loops[0], { x: 0, y: 0, rot }), [x0, x1, y0, y1] = [0, 1].flatMap((k) => { const v = pts.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; });
    const m = 0.02 * w, side = (lo, hi) => (lo + hi) / 2 + (rnd() - 0.5) * 0.6 * Math.max(0, hi - lo);
    return { x: side(m - x0, w - m - x1), y: side(h * FLOOR + m - y0, h - m - y1), rot };
  }

  // The outline of a spatter stain: an ellipse with width / length = sin(angle), and a tail at a low angle.
  function drop(rnd, { x, y, alpha, dir, width }) {
    const b = width / 2, a = b / Math.sin(alpha * RAD), tail = alpha < 50 ? b * rnd.between(0.8, 2) * Math.min(1, (54 - alpha) / 20) : 0, pts = [];
    for (let i = 0; i < 20; i++) {
      const th = (i / 20) * 2 * Math.PI, c = Math.cos(th), s = Math.sin(th), k = 1 + 0.05 * (rnd() - 0.5);
      pts.push(i === 0 && tail ? [a + tail, 0] : [a * c * k, b * s * k * (tail && c > 0.75 ? 0.62 : 1)]);
    }
    return { x, y, alpha, dir, width, outline: place(pts, { x, y, rot: dir }) };
  }

  // Impact: straight lines from one point in front of the wall, evenly in all directions.
  function impact(rnd, level, w, h, near) {
    const a = rnd.between(0, 2 * Math.PI), r = rnd.between(6, 13), z = rnd.between(24, 32), many = [3800, 3000, 2300][level - 1], stains = [];
    const source = near ? { x: near.x + r * Math.cos(a), y: near.y + r * Math.sin(a), z } : { x: w * rnd.between(0.4, 0.6), y: h * rnd.between(0.5, 0.68), z };
    while (stains.length < many) {
      const x = rnd() * w, y = h * FLOOR + rnd() * h * (1 - FLOOR), d = Math.hypot(x - source.x, y - source.y);
      if (rnd() > (1 + (d / source.z) ** 2) ** -1.5) continue; // farther away the same drops spread over more wall
      stains.push(drop(rnd, { x, y, alpha: Math.max(12, Math.atan2(source.z, d) / RAD), dir: norm(Math.atan2(y - source.y, x - source.x) / RAD), width: 0.07 + 0.3 * rnd() ** 3 }));
    }
    return { source, stains };
  }

  // Cast-off: the tip of an object turns in a circle and comes closer to the wall. A drop leaves along the tangent and flies straight.
  // With the tip at angle th, in a swing square to the wall, the drop hits at 90 - th degrees: first almost round stains, further on longer ones.
  function swing(rnd, level, dir, shift) {
    const R = rnd.between(55, 75), z = R * rnd.between(1.08, 1.2), tilt = rnd.between(-8, 8) * RAD, wide = [0.5, 0.9, 1.4][level - 1], stains = [];
    for (let i = Math.round(rnd.between(30, 42)); i > 0; i--) {
      const th = rnd.between(12, 74) * RAD, along = (z / Math.cos(tilt)) * Math.tan(th) - R / Math.cos(th); // cm along the wall, in the direction of the swing
      const turn = Math.atan2(Math.cos(th) * Math.sin(tilt), Math.sin(th)) / RAD; // a swing that is not square to the wall turns the stains, the round ones most
      stains.push({ along, side: shift + (rnd() + rnd() - 1) * wide, alpha: Math.asin(Math.cos(th) * Math.cos(tilt)) / RAD, dir: norm(dir + turn + (rnd() - 0.5) * 6), width: rnd.between(0.2, 0.6) });
    }
    return stains;
  }
  function castoff(rnd, level, w, h) {
    for (;;) {
      const dir = rnd.between(0, 360), trails = level === 1 ? 1 : 2, gap = rnd.between(5, 11);
      const raw = Array.from({ length: trails }, (_, i) => swing(rnd, level, dir, (i - (trails - 1) / 2) * gap));
      const all = raw.flat(), mid = (Math.min(...all.map((s) => s.along)) + Math.max(...all.map((s) => s.along))) / 2, c = Math.cos(dir * RAD), n = Math.sin(dir * RAD), side = all.reduce((q, s) => q + s.side, 0) / all.length;
      const cx = w * rnd.between(0.45, 0.55), cy = h * rnd.between(0.55, 0.62);
      const seen = raw.map((t) => t.map((s) => ({ ...s, x: cx + (s.along - mid) * c - (s.side - side) * n, y: cy + (s.along - mid) * n + (s.side - side) * c })).filter((s) => s.x > 1.5 && s.x < w - 1.5 && s.y > h * FLOOR + 1.5 && s.y < h - 1.5));
      if (seen.some((t) => t.length < 18)) continue;
      return { dir, trails, stains: seen.flat().map((s) => ({ ...drop(rnd, s), along: s.along })) };
    }
  }

  // Streaks run along u (the direction of the motion) at a distance v from the middle: from u0 to u1, with strength a0 to a1.
  function swipe(rnd, level, unclear) {
    const long = rnd.between(15, 23), wide = rnd.between(4, 9), streaks = [], feather = [0.6, 0.5, 0.4][level - 1], wave = rnd.between(0, 6);
    for (let i = 0; i < wide * 34; i++) {
      const v = (rnd() - 0.5) * wide, edge = 0.35 * Math.sin(v * 1.7 + wave) + 0.25 * (rnd() - 0.5) - long / 2, thick = rnd.between(0.05, 0.22), a = rnd.between(0.25, 0.75);
      if (unclear) streaks.push({ v, u0: -long / 2 + long * 0.28 * rnd(), u1: long / 2 - long * 0.28 * rnd(), w: thick, a0: a * 0.6, a1: a * 0.6 });
      else streaks.push({ v, u0: edge, u1: edge + long * (1 - feather * rnd() ** 0.8), w: thick, a0: Math.min(0.95, a * 1.25), a1: a * [0.1, 0.18, 0.28][level - 1] });
    }
    return { streaks, long, wide, bend: rnd.between(-0.003, 0.003) * level };
  }
  // First there were wet stains; something moved through them and dragged the blood along. Their edge had already dried a little.
  function wipe(rnd, level) {
    const wide = rnd.between(5, 8), stains = [], streaks = [], n = 1 + Math.floor(rnd() * 3), reach = [2.6, 2, 1.3][level - 1];
    for (let i = 0; i < n; i++) {
      const r = rnd.between(1.6, 2.6) * (n === 1 ? 1.25 : 1), u = (i - (n - 1) / 2) * 6.5 - 2.5 + rnd.between(-0.6, 0.6), v = rnd.pick([-1, 1]) * wide * rnd.between(0.18, 0.42);
      const waves = [2, 3, 5].map((k) => [k, rnd.between(0.02, 0.07), rnd.between(0, 6.28)]);
      stains.push({ u, v, r, outline: Array.from({ length: 72 }, (_, k) => { const t = (k / 72) * 2 * Math.PI, q = r * (1 + waves.reduce((s, [m, z, p]) => s + z * Math.sin(m * t + p), 0)); return [u + q * Math.cos(t), v + q * Math.sin(t)]; }) });
      for (let k = 0; k < r * 60; k++) {
        const sv = v + (rnd() * 2 - 1) * r * 0.97, half = Math.sqrt(Math.max(0, r * r - (sv - v) ** 2));
        if (Math.abs(sv) > wide / 2) continue;
        streaks.push({ v: sv, u0: u + half * rnd.between(-0.2, 0.7), u1: u + half + r * reach * rnd.between(0.15, 1), w: rnd.between(0.04, 0.18), a0: rnd.between(0.35, 0.8), a1: 0.04 });
      }
    }
    return { stains, streaks, wide, bend: 0, long: 6.5 * n + 6 };
  }

  function build(code, level) {
    const rnd = random(`pattern ${code}`), pick = rnd() * 6; // a void is the most frequent
    const [kind, hasObject] = pick < 1 ? ['contact', true] : pick < 2 ? ['swipe', false] : pick < 3 ? ['wipe', false] : pick < 4 ? ['castoff', false] : ['impact', pick < 5.4];
    const wall = kind === 'castoff' || kind === 'impact', w = wall ? 80 : 48, h = w * 0.75, pool = wall ? 'big' : 'small';
    const real = hasObject ? rnd.pick(Object.values(OBJECTS).filter((o) => o.pool === pool)) : null;
    const ex = { kind, w, h, seed: code, surface: ['tile', rnd.pick(['tile', 'paint']), rnd.pick(['paint', 'wood'])][level - 1], options: choices(rnd, level, pool, real), object: real?.id ?? null, dir: null, stains: [] };
    if (kind === 'contact') Object.assign(ex, { place: spot(rnd, real, w, h, rnd.between(0, 360)), partial: level === 3 });
    if (kind === 'swipe' || kind === 'wipe') {
      const unclear = kind === 'swipe' && level > 1 && rnd() < 0.3, turn = rnd.between(0, 360);
      Object.assign(ex, { smear: { ...(kind === 'swipe' ? swipe(rnd, level, unclear) : wipe(rnd, level)), x: w * rnd.between(0.46, 0.54), y: h * rnd.between(0.56, 0.6), rot: turn }, dir: unclear ? null : turn, unclear });
    }
    if (kind === 'castoff') Object.assign(ex, castoff(rnd, level, w, h));
    if (kind === 'impact') {
      if (real) ex.place = spot(rnd, real, w, h, level === 1 ? 0 : rnd.between(0, 360));
      Object.assign(ex, impact(rnd, level, w, h, ex.place));
      if (real) {
        const loops = real.loops.map((l) => place(l, ex.place));
        // Flat against the wall gives a sharp edge, which cuts through stains. At level 3 the object stood a little away from it.
        ex.sharp = level < 3;
        ex.stains = ex.stains.filter((s) => !inside(loops, s.x + (level === 3 ? rnd.between(-0.3, 0.3) : 0), s.y + (level === 3 ? rnd.between(-0.3, 0.3) : 0)));
      }
    }
    return ex;
  }
  return { KINDS, OBJECTS, FLOOR, place, inside, build };
})();
globalThis.Pattern = Pattern;
