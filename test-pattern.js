// node --test    Checks the invented patterns: does every picture really show what the answer says?
const test = require('node:test');
const assert = require('node:assert');
for (const f of ['stain', 'pattern', 'exercise']) require(`./${f}.js`);
const { RAD } = Stain, { OBJECTS, place, inside } = Pattern;
const turned = Exercise.turned;
const all = [1, 2, 3].flatMap((level) => Array.from({ length: 200 }, (_, i) => { const code = `P${level}-${String(i).padStart(4, '0')}`; return { code, level, x: Exercise.build(code).pattern }; }));
const only = (f) => { const list = all.filter(({ x }) => f(x)); assert.ok(list.length > 20, `only ${list.length}`); return list; };

test('patterns: the same code gives the same exercise, every kind occurs, and the options hold the answer', () => {
  assert.deepEqual(Exercise.build('P2-0042'), Exercise.build('P2-0042'));
  assert.equal(Exercise.parse('p3-0150').mode, 'P');
  for (const level of [1, 2, 3]) for (const kind of [...Pattern.KINDS, 'void']) {
    const n = all.filter((e) => e.level === level && (kind === 'void' ? e.x.kind === 'impact' && e.x.object : e.x.kind === kind)).length;
    assert.ok(n >= 12, `${kind} at level ${level}: ${n} of 200`);
  }
  for (const { code, level, x } of all) {
    assert.equal(new Set(x.options).size, 4, code);
    if (x.object) assert.ok(x.options.includes(x.object), code);
    assert.equal(new Set(x.options.map((id) => OBJECTS[id].shape)).size, level === 1 ? 4 : 3, `${code}: shapes`);
  }
});

test('objects: closed shapes of the stated size, and the two sizes of a shape differ clearly', () => {
  for (const o of Object.values(OBJECTS)) {
    const [w, h] = [0, 1].map((k) => { const v = o.loops[0].map((p) => p[k]); return Math.max(...v) - Math.min(...v); });
    assert.ok(Math.abs(w - o.w) < 0.08 * o.w && Math.abs(h - o.h) < 0.02 * o.h, `${o.id}: ${w} x ${h}`);
    for (const q of Object.values(OBJECTS)) if (q !== o && q.shape === o.shape && q.pool === o.pool) assert.ok(Math.max(q.h / o.h, o.h / q.h) > 1.3, `${o.id} and ${q.id}`);
  }
});

test('prints and voids lie completely in the picture, above the scale', () => {
  for (const { code, x } of only((e) => e.object)) for (const [a, b] of place(OBJECTS[x.object].loops[0], x.place)) assert.ok(a > 0 && a < x.w && b > x.h * Pattern.FLOOR && b < x.h, code);
});

test('a void is empty, and has enough spatter around it to show its shape', () => {
  for (const { code, level, x } of only((e) => e.kind === 'impact' && e.object)) {
    const o = OBJECTS[x.object], loops = (k) => o.loops.map((l) => place(l.map(([a, b]) => [a * k, b * k]), x.place));
    const within = x.stains.filter((s) => inside(loops(1), s.x, s.y)).length;
    if (level < 3) assert.equal(within, 0, code);
    // At level 3 the edge is up to 0.3 cm vague, so a narrow neck may hold a stray stain.
    const stray = x.stains.filter((s) => inside([loops(0.8)[0]], s.x, s.y) && !(o.loops[1] && inside([loops(1)[1]], s.x, s.y))).length;
    assert.ok(stray <= (level === 3 ? 5 : 0), `${code}: ${stray} stains in the void`);
    const ring = x.stains.filter((s) => inside([loops(1.3)[0]], s.x, s.y)).length;
    assert.ok(ring >= 12, `${code}: ${ring} stains around ${x.object}`);
  }
});

test('impact: every stain points away from the source, with tan(angle) = height / distance', () => {
  for (const { code, x } of only((e) => e.kind === 'impact').slice(0, 30)) for (const s of x.stains) {
    const dx = s.x - x.source.x, dy = s.y - x.source.y;
    assert.ok(turned(s.dir, Math.atan2(dy, dx) / RAD) < 1e-6, code);
    if (s.alpha > 12) assert.ok(Math.abs(Math.tan(s.alpha * RAD) * Math.hypot(dx, dy) - x.source.z) < 1e-6, code);
  }
});

test('cast-off: the stains lie along the swing, point along it, and get longer', () => {
  for (const { code, x } of only((e) => e.kind === 'castoff')) {
    const c = Math.cos(x.dir * RAD), n = Math.sin(x.dir * RAD), along = x.stains.map((s) => s.x * c + s.y * n), side = x.stains.map((s) => s.y * c - s.x * n);
    const width = Math.max(...side) - Math.min(...side), length = Math.max(...along) - Math.min(...along);
    assert.ok(length > 1.8 * width, `${code}: ${length} by ${width}`);
    const long = x.stains.filter((s) => s.alpha < 50), mean = Math.atan2(long.reduce((q, s) => q + Math.sin(s.dir * RAD), 0), long.reduce((q, s) => q + Math.cos(s.dir * RAD), 0)) / RAD;
    assert.ok(long.length >= 8 && turned(mean, x.dir) < Exercise.AIM * 0.6, `${code}: ${long.length} long stains, ${turned(mean, x.dir)} degrees off`);
    const order = [...x.stains].sort((a, b) => a.along - b.along), third = Math.floor(order.length / 3), avg = (l) => l.reduce((q, s) => q + s.alpha, 0) / l.length;
    assert.ok(avg(order.slice(0, third)) > avg(order.slice(-third)) + 8, `${code}: the stains do not get longer`);
  }
});

// The geometry of the swing, worked out a second time with vectors instead of the formula in pattern.js.
test('cast-off: a drop that leaves a circle along the tangent lands where the formula says', () => {
  const R = 60, z = 70;
  for (const deg of [15, 40, 70]) {
    const th = deg * RAD, dt = 1e-6, tip = (a) => [-R * Math.cos(a), z - R * Math.sin(a)], [p, q] = [tip(th), tip(th + dt)], v = [(q[0] - p[0]) / dt, (q[1] - p[1]) / dt];
    const t = -p[1] / v[1], hit = p[0] + v[0] * t;
    assert.ok(Math.abs(hit - (z * Math.tan(th) - R / Math.cos(th))) < 1e-3, `${deg}: ${hit}`);
    assert.ok(Math.abs(Math.atan2(-v[1], v[0]) / RAD - (90 - deg)) < 1e-3, `${deg}: angle`);
  }
});

test('swipes and wipes: the blood thins out in the direction of the answer, and only then', () => {
  // Strength of the blood near an end: the streaks that reach it, with their strength there.
  const ink = (s, u) => s.streaks.reduce((q, k) => q + (u >= k.u0 && u <= k.u1 ? (k.a0 + (k.a1 - k.a0) * ((u - k.u0) / (k.u1 - k.u0))) * k.w : 0), 0);
  for (const { code, x } of only((e) => e.kind === 'swipe')) {
    const s = x.smear, ratio = ink(s, s.long / 2 - 1.5) / ink(s, -s.long / 2 + 1.5);
    assert.equal(x.dir === null, x.unclear, code);
    if (x.unclear) assert.ok(ratio > 0.6 && ratio < 1.7, `${code}: ${ratio}`); else assert.ok(ratio < 0.45, `${code}: ${ratio}`);
  }
  for (const { code, x } of only((e) => e.kind === 'wipe')) for (const b of x.smear.stains) {
    const past = x.smear.streaks.filter((k) => k.u1 > b.u + b.r && Math.abs(k.v - b.v) < b.r).length, before = x.smear.streaks.filter((k) => k.u0 < b.u - b.r * 1.2 && Math.abs(k.v - b.v) < b.r && k.u1 > b.u - b.r && k.u0 > b.u - 3 * b.r).length;
    assert.ok(past > 15, `${code}: ${past}`);
    if (x.smear.stains.length === 1) assert.equal(before, 0, code);
  }
});

test('patterns: scoring', () => {
  const real = { kind: 'swipe', dir: 350, object: null };
  const s = (mine) => Exercise.scorePattern(real, { ...real, ...mine });
  assert.ok(s({}).right && s({ dir: 9 }).right && !s({ dir: 11 }).right);
  assert.ok(s({ dir: 175 }).reversed && !s({ dir: 175 }).dirRight);
  assert.ok(!s({ dir: null }).dirRight && !s({ object: 'plate' }).objectRight && !s({ kind: 'wipe' }).kindRight);
  const none = Exercise.scorePattern({ kind: 'impact', dir: null, object: 'mug' }, { kind: 'impact', dir: null, object: 'mug' });
  assert.ok(none.right && none.off === null);
  assert.ok(!Exercise.scorePattern({ kind: 'impact', dir: null, object: null }, { kind: 'impact', dir: 0, object: null }).dirRight);
});
