'use strict';
// Turns a code such as V2-4821 into an exercise, and scores the answers. No screen in here.
// V = one stain, W = a wall, P = a pattern; then the level (1 to 3) and a number of four digits.
const Exercise = (() => {
  const { RAD, norm } = Stain;
  // Our own choices, not limits from a standard.
  const SIZE = 0.05;     // width and length count when they are at most 5% off
  const TURN = 5;        // degrees for the direction, up to an angle of 60 degrees; see turn()
  const SUM = 0.6;       // degrees between the typed angle and the angle that follows from the own measurement
  const NEAR = 6;        // cm between the marked and the real convergence point
  const FAR = 0.15;      // the distance to the wall counts when it is at most 15% off
  const AIM = 20;        // degrees for the direction in a pattern
  const NEEDED = 4;      // measured stains needed for a wall

  function parse(text) {
    const m = /^\s*([VWP])\s*([1-3])\s*-?\s*(\d{4})\s*$/i.exec(text);
    return m && { mode: m[1].toUpperCase(), level: Number(m[2]), code: `${m[1].toUpperCase()}${m[2]}-${m[3]}` };
  }
  const newCode = (mode, level) => `${mode}${level}-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;
  function build(code) {
    const { mode, level } = parse(code);
    if (mode === 'W') return { code, mode, level, wall: Stain.wall(level, code) };
    if (mode === 'P') return { code, mode, level, pattern: { level, ...Pattern.build(code, level) } };
    const rnd = Stain.random(`exercise ${code}`);
    const alpha = rnd.between([15, 11, 10][level - 1], [58, 70, 80][level - 1]);
    const stain = Stain.make({ alpha, width: rnd.between([4, 2.5, 1.5][level - 1], 8), dir: rnd.between(0, 360), level, seed: code });
    return { code, mode, level, stain, photo: Stain.photo(stain, code) };
  }

  const angle = (width, length) => Math.asin(Math.min(1, width / length)) / RAD;
  const turned = (a, b) => Math.abs(norm(a - b + 180) - 180);
  // The lowest and highest angle that count: the same 5% on width / length is a small error at 20 degrees and a large one at 75.
  const range = (alpha) => [Math.max(0, 1 - SIZE), 1 + SIZE].map((k) => Math.asin(Math.min(1, Math.sin(alpha * RAD) * k)) / RAD);

  // The rounder a stain, the less its long axis can be seen: by 1 / cos2. At 70 degrees 11 degrees count, and never more than 30.
  const turn = (alpha) => Math.min(30, TURN * Math.max(1, 0.25 / Math.cos(alpha * RAD) ** 2));

  // mine: { width, length, dir } of the ellipse that was placed; typed: the angle that was filled in.
  function scoreStain(stain, mine, typed) {
    const own = angle(mine.width, mine.length), [low, high] = range(stain.alpha);
    const width = mine.width / stain.width - 1, length = mine.length / stain.length - 1, off = turned(mine.dir, stain.dir);
    const summed = Math.abs(typed - own) <= SUM;
    const slip = summed ? null : Math.abs(typed - own * RAD) < 0.02 ? 'radians' : Math.abs(typed - (90 - own)) <= SUM ? 'cosine' : Math.abs(typed - Math.atan(mine.width / mine.length) / RAD) <= SUM ? 'tangent' : 'other';
    return { own, width, length, off, error: typed - stain.alpha, low, high, slip, summed,
      sizeRight: Math.abs(width) <= SIZE && Math.abs(length) <= SIZE, turn: turn(stain.alpha), dirRight: off <= turn(stain.alpha), reversed: off >= 175 - turn(stain.alpha),
      angleRight: typed >= low - 1e-9 && typed <= high + 1e-9 };
  }

  // The point with the smallest squared distance to all lines, or null when the lines are (almost) parallel.
  function cross(lines) {
    let [a, b, c, d, e] = [0, 0, 0, 0, 0];
    for (const l of lines) { const nx = -Math.sin(l.dir * RAD), ny = Math.cos(l.dir * RAD), k = nx * l.x + ny * l.y; a += nx * nx; b += nx * ny; c += ny * ny; d += nx * k; e += ny * k; }
    const det = a * c - b * b;
    return det < 1e-3 * lines.length ** 2 ? null : { x: (c * d - b * e) / det, y: (a * e - b * d) / det };
  }
  // Per stain the distance to the marked point (cm) and the distance to the wall that follows from it: d x tan(angle).
  const heights = (used, point) => used.map((m) => { const d = Math.hypot(m.x - point.x, m.y - point.y), alpha = angle(m.width, m.length); return { nr: m.nr, d, alpha, z: d * Math.tan(alpha * RAD) }; });
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

  // used: the measured stains that take part, each { nr, x, y, width, length, dir }.
  function scoreWall(wall, used, point, typed) {
    const rows = heights(used, point), own = mean(rows.map((r) => r.z)), o = wall.origin;
    const kinds = (kind) => used.filter((m) => wall.stains[m.nr - 1].kind === kind).map((m) => m.nr);
    const reversed = used.filter((m) => turned(m.dir, wall.stains[m.nr - 1].stain.dir) > 90).map((m) => m.nr);
    const off = Math.hypot(point.x - o.x, point.y - o.y), error = typed - o.z;
    return { rows, own, off, error, steep: kinds('steep'), other: kinds('other'), reversed, best: cross(used),
      pointRight: off <= NEAR, summed: Math.abs(typed / own - 1) <= 0.03, wallRight: Math.abs(error) <= FAR * o.z };
  }
  // mine: { kind, dir, object }; dir is null for "no direction to give", object is null for "no object".
  function scorePattern(real, mine) {
    const both = real.dir !== null && mine.dir !== null, off = both ? turned(real.dir, mine.dir) : null;
    const kindRight = mine.kind === real.kind, dirRight = both ? off <= AIM : real.dir === mine.dir, objectRight = mine.object === real.object;
    return { off, reversed: both && off >= 180 - AIM, kindRight, dirRight, objectRight, right: kindRight && dirRight && objectRight };
  }
  return { AIM, scorePattern, SIZE, NEAR, FAR, NEEDED, parse, newCode, build, angle, range, turned, scoreStain, cross, heights, scoreWall };
})();
globalThis.Exercise = Exercise;
