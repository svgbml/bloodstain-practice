// node --test    Checks the invented stains against the formula, and the scoring against known answers.
const test = require('node:test');
const assert = require('node:assert');
for (const f of ['stain', 'exercise']) require(`./${f}.js`);
const close = (a, b, d, why) => assert.ok(Math.abs(a - b) <= d, `${why}: ${a} instead of ${b}`);
const codes = (mode, n) => Array.from({ length: n }, (_, i) => `${mode}${1 + (i % 3)}-${String(i * 7).padStart(4, '0')}`);

test('width and length of the drawn outline give the angle back, away from the tail', () => {
  for (const alpha of [10, 20, 30, 45, 60, 75]) for (const dir of [0, 37, 200]) {
    const s = Stain.make({ alpha, width: 5, dir, level: 1, seed: `t${alpha}` });
    close(Exercise.angle(s.width, s.length), alpha, 1e-9, 'angle');
    // Turn the outline back; measure the sides and the back, which have no tail.
    const c = Math.cos(dir * Stain.RAD), n = Math.sin(dir * Stain.RAD), pts = s.outline.map(([x, y]) => [x * c + y * n, y * c - x * n]);
    const back = -Math.min(...pts.map((p) => p[0])), side = Math.max(...pts.filter((p) => Math.abs(p[0]) < s.length * 0.1).map((p) => p[1]));
    close(back * 2, s.length, s.length * 0.07, `length at ${alpha}`);
    close(side * 2, s.width, s.width * 0.07, `width at ${alpha}`);
    if (alpha <= 30) assert.ok(Math.max(...pts.map((p) => p[0])) > s.length / 2 + 1, 'a low angle has a tail at the front');
  }
});

test('sin, known values', () => {
  close(Exercise.angle(5, 10), 30, 1e-9, '5 / 10');
  close(Exercise.angle(3, 3), 90, 1e-9, 'round');
  const [low, high] = Exercise.range(30);
  close(low, 28.36, 0.01, 'low'); close(high, 31.67, 0.01, 'high');
});

test('every exercise fits in its photo and the same code gives the same exercise', () => {
  for (const code of codes('V', 600)) {
    const { stain, photo: p } = Exercise.build(code);
    for (const [x, y] of stain.outline) assert.ok(p.x + x > 0 && p.x + x < p.w && p.y + y > p.h * 0.16 && p.y + y < p.h, code);
  }
  assert.deepEqual(Exercise.build('V2-0042'), Exercise.build('V2-0042'));
  assert.deepEqual(Exercise.parse(' w3 0007 '), { mode: 'W', level: 3, code: 'W3-0007' });
  assert.equal(Exercise.parse('X1-0001'), null);
});

test('one stain: a perfect answer, and the usual mistakes', () => {
  const s = Stain.make({ alpha: 30, width: 5, dir: 40, level: 1, seed: 'a' }), mine = { width: 5, length: 10, dir: 40 };
  const good = Exercise.scoreStain(s, mine, 30);
  assert.ok(good.angleRight && good.dirRight && good.sizeRight && good.summed);
  assert.equal(Exercise.scoreStain(s, mine, 0.52).slip, 'radians');
  assert.equal(Exercise.scoreStain(s, mine, 60).slip, 'cosine');
  assert.equal(Exercise.scoreStain(s, mine, 26.6).slip, 'tangent');
  assert.ok(Exercise.scoreStain(s, { ...mine, dir: 220 }, 30).reversed);
  assert.ok(Exercise.scoreStain(s, { ...mine, dir: 359 }, 30).off === 41);
  const tail = Exercise.scoreStain(s, { ...mine, length: 12 }, 24.6); // the tail was measured too
  assert.ok(tail.summed && !tail.angleRight && !tail.sizeRight);
});

test('walls: the lines of the good stains meet in the origin, and the distance follows', () => {
  for (const code of codes('W', 300)) {
    const { wall, level } = Exercise.build(code), good = wall.stains.filter((s) => s.kind === 'good');
    const used = good.map((s) => ({ nr: s.nr, x: s.x, y: s.y, width: s.stain.width, length: s.stain.length, dir: s.stain.dir }));
    const p = Exercise.cross(used), r = Exercise.scoreWall(wall, used, p, wall.origin.z);
    close(p.x, wall.origin.x, 1e-6, code); close(p.y, wall.origin.y, 1e-6, code); close(r.own, wall.origin.z, 1e-6, code);
    assert.ok(r.pointRight && r.wallRight && r.summed && !r.other.length && !r.reversed.length, code);
    assert.equal(wall.stains.length - good.length, 2 * (level - 1));
    for (const s of wall.stains.filter((x) => x.kind === 'other')) { // its line misses the origin by more than the margin, or runs the other way
      const a = s.stain.dir * Stain.RAD, u = (s.x - wall.origin.x) * Math.cos(a) + (s.y - wall.origin.y) * Math.sin(a), miss = Math.abs(-(wall.origin.x - s.x) * Math.sin(a) + (wall.origin.y - s.y) * Math.cos(a));
      assert.ok(miss > Exercise.NEAR || u < 0, code);
    }
  }
  assert.equal(Exercise.cross([{ x: 0, y: 0, dir: 10 }, { x: 5, y: 9, dir: 190 }]), null);
});

// The rough edge may not make an exercise unfair: the ellipse that fits the edge best has to be marked right.
// The fit uses the edge without the tail and leaves out the spines, as a person does.
test('a careful fit to the edge gives the right answer', () => {
  const fit = (s) => {
    const c = Math.cos(s.dir * Stain.RAD), n = Math.sin(s.dir * Stain.RAD);
    let [a, b, x, y, turn, limit] = [s.length / 2, s.width / 2, 0, 0, 0, Infinity];
    const edge = s.outline.map(([u, v]) => [u * c + v * n, v * c - u * n]).filter(([u]) => u < 0.78 * a);
    for (let round = 0; round < 14; round++) {
      const A = Array.from({ length: 5 }, () => Array(5).fill(0)), B = Array(5).fill(0), off = [];
      for (const [px, py] of edge) {
        const u = (px - x) * Math.cos(turn) + (py - y) * Math.sin(turn), v = (py - y) * Math.cos(turn) - (px - x) * Math.sin(turn);
        const g = Math.hypot((2 * u) / a ** 2, (2 * v) / b ** 2), d = ((u / a) ** 2 + (v / b) ** 2 - 1) / g;
        off.push(Math.abs(d));
        if (Math.abs(d) > limit) continue;
        const J = [(-2 * u * u) / a ** 3, (-2 * v * v) / b ** 3, (-2 * u) / a ** 2, (-2 * v) / b ** 2, 2 * u * v * (1 / a ** 2 - 1 / b ** 2)].map((z) => z / g);
        for (let i = 0; i < 5; i++) { B[i] -= J[i] * d; for (let j = 0; j < 5; j++) A[i][j] += J[i] * J[j]; }
      }
      const [da, db, dx, dy, dt] = Stain.solve(A, B);
      a += da; b += db; x += dx * Math.cos(turn) - dy * Math.sin(turn); y += dx * Math.sin(turn) + dy * Math.cos(turn); turn += dt;
      off.sort((p, q) => p - q);
      if (round > 1) limit = 2.5 * off[off.length >> 1] + 1e-9;
    }
    return { width: 2 * b, length: 2 * a, dir: s.dir + turn / Stain.RAD };
  };
  for (const [level, least] of [[1, 0.98], [2, 0.95], [3, 0.88]]) {
    let right = 0;
    for (let i = 0; i < 300; i++) {
      const { stain } = Exercise.build(`V${level}-${String(i).padStart(4, '0')}`), mine = fit(stain), r = Exercise.scoreStain(stain, mine, Exercise.angle(mine.width, mine.length));
      if (r.angleRight && r.dirRight) right++;
    }
    assert.ok(right / 300 >= least, `level ${level}: ${right} of 300`);
  }
});
