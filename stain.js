'use strict';
// Makes invented bloodstains and walls. No screen in here, so test.js can run it.
// Lengths of a stain are in mm. Directions are in degrees: 0 = to the right, counter-clockwise, y upwards.
const Stain = (() => {
  const RAD = Math.PI / 180;

  function random(text) { // the same text always gives the same numbers
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    const next = () => { h = (h + 0x6d2b79f5) | 0; let x = Math.imul(h ^ (h >>> 15), 1 | h); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    next.between = (a, b) => a + (b - a) * next();
    next.pick = (list) => list[Math.floor(next() * list.length)];
    return next;
  }

  function solve(A, b) { // linear equations, by elimination
    const n = b.length, M = A.map((r, i) => [...r, b[i]]);
    for (let i = 0; i < n; i++) {
      const p = M.reduce((best, r, k) => (k >= i && Math.abs(r[i]) > Math.abs(M[best][i]) ? k : best), i);
      [M[i], M[p]] = [M[p], M[i]];
      for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; }
    }
    return M.map((r, i) => r[n] / r[i]);
  }

  // The body of the stain is an ellipse with width / length = sin(angle): that is the answer.
  // Everything a drop adds to it (tail, scallops, spines, satellites, a rough edge) is drawn around that ellipse.
  function make({ alpha, width, dir, level, seed }) {
    const rnd = random(`stain ${seed}`), b = width / 2, a = b / Math.sin(alpha * RAD);
    const rough = [0.006, 0.013, 0.024][level - 1] * b;
    const waves = [4, 6, 7, 11, 16].map((n) => ({ n, size: rnd.between(0.5, 1) / Math.sqrt(n / 4), at: rnd.between(0, 2 * Math.PI) }));
    const raw = (th) => waves.reduce((sum, w) => sum + w.size * Math.sin(w.n * th + w.at), 0);
    // A rough edge may not hide another ellipse than the one that is the answer. So the part of the roughness that
    // looks like a longer, wider, moved or turned ellipse is taken out, over the part of the edge without a tail.
    const modes = (th) => { const c = Math.cos(th), n = Math.sin(th), l = Math.hypot(c / a, n / b), nx = c / a / l, ny = n / b / l; return [nx * c, ny * n, nx, ny, (ny * a * c - nx * b * n) / a]; };
    const A = Array.from({ length: 5 }, () => Array(5).fill(0)), B = Array(5).fill(0);
    for (let i = 0; i < 360; i++) {
      const th = i * RAD;
      if (Math.cos(th) > 0.78) continue;
      const m = modes(th), r = raw(th), step = Math.hypot(a * Math.sin(th), b * Math.cos(th)); // every mm of edge counts the same
      for (let p = 0; p < 5; p++) { B[p] += m[p] * r * step; for (let q = 0; q < 5; q++) A[p][q] += m[p] * m[q] * step; }
    }
    const fix = solve(A, B), wobble = (th) => rough * (raw(th) - modes(th).reduce((sum, m, p) => sum + m * fix[p], 0));
    // A low angle gives a tail at the front; a steep one gives scallops and spines, most of them at the front.
    const tail = alpha < 48 ? b * rnd.between(0.9, 2.2) * Math.min(1, (52 - alpha) / 22) * [0.7, 1, 1.25][level - 1] : 0;
    const spikes = alpha >= 35 ? Array.from({ length: Math.round(rnd.between(9, 15)) }, () => { const th = rnd.between(-1, 1) * (alpha > 65 ? Math.PI : 1.2), front = (1 + Math.cos(th)) / 2; return { th, size: b * rnd.between(0.05, 0.2) * (0.12 + 0.88 * front ** 1.5) * Math.min(1, (alpha - 25) / 25), wide: rnd.between(0.05, 0.11) }; }) : [];
    const outline = [], N = 360;
    const u0 = 0.8 * a, e0 = 0.6 * b, slope = (4 / 3) * (b / a), tip = 0.13 * b, end = a + tail;
    for (let i = 0; i < N; i++) {
      const th = (i / N) * 2 * Math.PI, c = Math.cos(th), s = Math.sin(th);
      if (tail && c > 0.8) continue; // the front is replaced by the tail below
      const nx = c / a, ny = s / b, nl = Math.hypot(nx, ny); // outward normal
      const out = wobble(th) + spikes.reduce((sum, k) => { const d = Math.atan2(Math.sin(th - k.th), Math.cos(th - k.th)); return Math.max(sum, k.size * Math.exp(-((d / k.wide) ** 2))); }, 0);
      outline.push([a * c + (nx / nl) * out, b * s + (ny / nl) * out]);
    }
    if (tail) {
      const half = (u) => (tip + (e0 - tip) * Math.exp((-(u - u0) * slope) / (e0 - tip))) * Math.sqrt(Math.max(0, 1 - ((u - u0) / (end - u0)) ** 8));
      const M = 40, side = (sign) => Array.from({ length: M + 1 }, (_, i) => { const u = u0 + ((end - u0) * i) / M; return [u, sign * half(u) + 0.35 * wobble(sign * (1 - i / M) * 0.6)]; });
      // The loop above runs from the upper front, round the back, to the lower front.
      outline.push(...side(-1), ...side(1).reverse());
    }
    const satellites = [], many = [rnd.between(0, 3), rnd.between(3, 8), rnd.between(6, 14)][level - 1] | 0;
    for (let i = 0; i < many; i++) {
      const r = b * rnd.between(0.03, 0.11);
      if (alpha < 48) { const u = end + b * rnd.between(0.25, 2.4); satellites.push({ x: u, y: b * rnd.between(-0.16, 0.16) * (1 + (u - end) / b), rx: r * rnd.between(1.2, 2.6), ry: r }); }
      else { const th = (rnd() + rnd() - 1) * Math.PI * 0.9, far = 1.22 + rnd() * 0.6; satellites.push({ x: a * Math.cos(th) * far, y: b * Math.sin(th) * far, rx: r, ry: r }); }
    }
    const turn = ([x, y]) => [x * Math.cos(dir * RAD) - y * Math.sin(dir * RAD), x * Math.sin(dir * RAD) + y * Math.cos(dir * RAD)];
    return { alpha, width, length: 2 * a, dir, tail, seed, level, outline: outline.map(turn),
      satellites: satellites.map((s) => { const [x, y] = turn([s.x, s.y]); return { ...s, x, y }; }) };
  }

  // The photo around a stain: how many mm it shows, and where the middle of the ellipse is (y upwards from the bottom).
  function photo(stain, seed) {
    const rnd = random(`photo ${seed}`), pts = [...stain.outline, ...stain.satellites.flatMap((s) => [[s.x - s.rx, s.y - s.rx], [s.x + s.rx, s.y + s.rx]])];
    const [x0, x1, y0, y1] = [0, 1].flatMap((k) => { const v = pts.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; });
    const w = [8, 10, 12, 16, 20, 25, 30, 40, 50, 60, 80, 100, 120, 160].find((n) => x1 - x0 < n * 0.86 && y1 - y0 < n * 0.75 * 0.7), h = w * 0.75;
    const room = [w * 0.94 - (x1 - x0), h * 0.78 - (y1 - y0)]; // the lowest part is for the scale
    return { w, h, x: w * 0.03 - x0 + room[0] * rnd.between(0.25, 0.75), y: h * 0.19 - y0 + room[1] * rnd.between(0.25, 0.75), surface: ['tile', rnd.pick(['tile', 'paint']), rnd.pick(['paint', 'wood'])][stain.level - 1], seed };
  }

  const WALL = { w: 150, h: 100 }; // cm
  // A wall with stains from one point, in straight lines. At level 2 and 3 also stains that do not belong to it.
  function wall(level, seed) {
    for (let attempt = 0; attempt < 50; attempt++) {
      const rnd = random(`wall ${seed} ${attempt}`);
      const origin = { x: rnd.between(50, 100), y: rnd.between(28, 62), z: rnd.between([25, 22, 20][level - 1], [45, 50, 55][level - 1]) };
      const kinds = [...Array([7, 7, 7][level - 1]).fill('good'), ...Array(level - 1).fill('steep'), ...Array(level - 1).fill('other')];
      const stains = [];
      for (const kind of kinds) {
        for (let n = 0; n < 300; n++) {
          const x = rnd.between(7, WALL.w - 7), y = rnd.between(7, WALL.h - 7);
          if (stains.some((s) => Math.hypot(s.x - x, s.y - y) < 14)) continue;
          const d = Math.hypot(x - origin.x, y - origin.y);
          let alpha = Math.atan2(origin.z, d) / RAD, dir = Math.atan2(y - origin.y, x - origin.x) / RAD;
          if (kind === 'good' && (alpha < 14 || alpha > 60)) continue;
          if (kind === 'steep' && (alpha < 72 || alpha > 84)) continue;
          if (kind === 'other') { if (d < 25) continue; alpha = rnd.between(18, 50); dir += rnd.pick([-1, 1]) * rnd.between(60, 150); }
          stains.push({ x, y, kind, alpha, dir: norm(dir), width: rnd.between(2.5, 6) });
          break;
        }
      }
      // Lines from all sides are needed: two almost parallel lines say little about where they cross.
      const good = stains.filter((s) => s.kind === 'good'), spread = Math.hypot(good.reduce((s, g) => s + Math.cos(2 * g.dir * RAD), 0), good.reduce((s, g) => s + Math.sin(2 * g.dir * RAD), 0)) / good.length;
      if (stains.length < kinds.length || spread > 0.6) continue;
      const order = stains.map((s) => [rnd(), s]).sort((p, q) => p[0] - q[0]).map(([, s]) => s);
      return { ...WALL, origin, stains: order.map((s, i) => { const stain = make({ ...s, level, seed: `${seed} ${i}` }); return { nr: i + 1, x: s.x, y: s.y, kind: s.kind, stain, photo: photo(stain, `${seed} ${i}`) }; }) };
    }
    throw new Error(`no wall for ${seed}`);
  }
  const norm = (deg) => ((deg % 360) + 360) % 360;
  return { RAD, WALL, random, solve, make, photo, wall, norm };
})();
globalThis.Stain = Stain;
