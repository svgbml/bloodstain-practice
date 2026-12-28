'use strict';
// The screen. kit.js supplies $, el, t, num, recall, remember, start and lang.
let level = recall('level', 1), ex = null, message = null, done = null, typed = '';
let nr = 1, measured = {}, point = null; // measured: per stain { x, y, width, length, dir, touched, use }; x and y in the photo, in mm
let showTrue = true;
const { TOOL: BLUE, TRUE: GREEN } = Draw;

const mode = () => ex.mode;
const spot = () => (mode() === 'W' ? ex.wall.stains[nr - 1] : ex); // the stain in the photo, with its photo
const mine = () => measured[nr];
const mm = (n) => `${n.toLocaleString(lang === 'nl' ? 'nl-NL' : 'en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} mm`;
const deg = (n, d = 1) => `${n.toLocaleString(lang === 'nl' ? 'nl-NL' : 'en-GB', { minimumFractionDigits: d, maximumFractionDigits: d })}°`;
const cm = (n) => `${num(n, 1)} cm`;
const signed = (n, f) => { const s = f(Math.abs(n)); return (/[1-9]/.test(s) ? (n < 0 ? '−' : '+') : '') + s; };
const used = () => Object.entries(measured).filter(([, m]) => m.touched && m.use).map(([n, m]) => { const s = ex.wall.stains[n - 1]; return { nr: Number(n), x: s.x, y: s.y, width: m.width, length: m.length, dir: m.dir }; });

// ---------- the photo of one stain, with the ellipse ----------
const ends = (e) => { const c = Math.cos(e.dir * Stain.RAD), s = Math.sin(e.dir * Stain.RAD), a = e.length / 2, b = e.width / 2; return { front: { x: e.x + a * c, y: e.y + a * s }, back: { x: e.x - a * c, y: e.y - a * s }, left: { x: e.x - b * s, y: e.y + b * c }, right: { x: e.x + b * s, y: e.y - b * c } }; };
const least = () => spot().photo.w * 0.012;
function change(values) {
  if (done) return;
  Object.assign(mine(), values);
  mine().touched = true;
  message = null;
  photoView.paint(); wallView.paint();
  renderTask();
}
const photoView = new View($('photoView'), {
  grab(p, reach) {
    if (done) return null;
    if (mode() === 'P') return PatternView.grab(p, reach);
    const e = mine(), h = ends(e);
    const near = Object.entries(h).map(([k, q]) => [Math.hypot(q.x - p.x, q.y - p.y), k]).sort((a, b) => a[0] - b[0])[0];
    if (near[0] <= reach) {
      const k = near[1], q = h[k], off = [q.x - p.x, q.y - p.y];
      if (k === 'front' || k === 'back') { // the other end stays where it is
        const fixed = h[k === 'front' ? 'back' : 'front'];
        return (now) => {
          const x = now.x + off[0], y = now.y + off[1], dx = x - fixed.x, dy = y - fixed.y, length = Math.max(least(), Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
          change({ length, dir: Stain.norm(a / Stain.RAD + (k === 'back' ? 180 : 0)), x: fixed.x + (length / 2) * Math.cos(a), y: fixed.y + (length / 2) * Math.sin(a) });
        };
      }
      return (now) => { const c = Math.cos(e.dir * Stain.RAD), s = Math.sin(e.dir * Stain.RAD); change({ width: Math.max(least(), 2 * Math.abs((now.x + off[0] - e.x) * -s + (now.y + off[1] - e.y) * c)) }); };
    }
    const c = Math.cos(e.dir * Stain.RAD), s = Math.sin(e.dir * Stain.RAD), u = (p.x - e.x) * c + (p.y - e.y) * s, v = (p.y - e.y) * c - (p.x - e.x) * s;
    if ((u / e.length) ** 2 + (v / e.width) ** 2 > 0.25) return null;
    const off = [e.x - p.x, e.y - p.y];
    return (now) => change({ x: now.x + off[0], y: now.y + off[1] });
  },
  key(e) {
    if (mode() === 'P') return !done && PatternView.key(e);
    const m = mine(), step = spot().photo.w * 0.002, arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (done || !(arrow || /^[rf]$/i.test(e.key))) return false;
    if (arrow && !e.shiftKey) change({ x: m.x + arrow[0] * step, y: m.y + arrow[1] * step });
    else if (arrow) change({ length: Math.max(least(), m.length + arrow[0] * step), width: Math.max(least(), m.width + arrow[1] * step) });
    else if (/f/i.test(e.key)) flip();
    else change({ dir: Stain.norm(m.dir + (e.shiftKey ? 1 : -1)) });
    return true;
  },
  draw(c, at, zoom) {
    if (mode() === 'P') return PatternView.draw(c, at, zoom);
    const e = mine(), s = spot();
    if (done && showTrue) {
      const real = { x: s.photo.x, y: s.photo.y, width: s.stain.width, length: s.stain.length, dir: s.stain.dir };
      Draw.ellipse(c, at, zoom, real, GREEN, [7, 6]);
      Draw.arrow(c, at(ends(real).front), real.dir, GREEN, 40);
    }
    if (done && !e.touched) return;
    Draw.ellipse(c, at, zoom, e, BLUE);
    const h = ends(e);
    Draw.arrow(c, at(h.front), e.dir, BLUE, 26);
    if (!done) for (const q of Object.values(h)) Draw.dot(c, at(q), BLUE);
  },
});
const flip = () => change({ dir: Stain.norm(mine().dir + 180) });

// ---------- the wall ----------
const ENLARGED = 4; // stains on the wall are drawn four times their size, or they would be too small to see
const wallView = new View($('wallView'), {
  grab(p, reach) { return !done && point && Math.hypot(point.x - p.x, point.y - p.y) <= reach ? (now) => { point = { x: now.x, y: now.y }; renderTask(); wallView.paint(); } : null; },
  point(p, reach) {
    const near = ex.wall.stains.map((s) => [Math.min(Math.hypot(s.x - p.x, s.y - p.y), Math.hypot(...label(s).map((v, i) => v - [p.x, p.y][i]))), s]).sort((a, b) => a[0] - b[0])[0];
    if (near[0] <= Math.max(reach, 3.2)) return choose(near[1].nr);
    if (done || p.x < 0 || p.y < 0 || p.x > ex.wall.w || p.y > ex.wall.h) return;
    point = p; message = null;
    renderTask(); wallView.paint();
  },
  key(e) {
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], far = e.shiftKey ? 5 : 0.5;
    if (!arrow || done) return false;
    point = point ? { x: point.x + arrow[0] * far, y: point.y + arrow[1] * far } : { x: ex.wall.w / 2, y: ex.wall.h / 2 };
    renderTask(); wallView.paint();
    return true;
  },
  draw(c, at, zoom) {
    const w = ex.wall, [x0, y0] = at({ x: 0, y: w.h }), [x1, y1] = at({ x: w.w, y: 0 });
    c.fillStyle = '#e7e4da'; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    c.strokeStyle = 'rgba(0,0,0,.09)'; c.lineWidth = 1; c.beginPath();
    for (let x = 10; x < w.w; x += 10) { c.moveTo(at({ x, y: 0 })[0], y0); c.lineTo(at({ x, y: 0 })[0], y1); }
    for (let y = 10; y < w.h; y += 10) { c.moveTo(x0, at({ x: 0, y })[1]); c.lineTo(x1, at({ x: 0, y })[1]); }
    c.stroke();
    for (const s of w.stains) { const [x, y] = at(s), k = (zoom / 10) * ENLARGED; Draw.blood(c, s.stain, ([u, v]) => [x + u * k, y - v * k], k); }
    c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
    for (const m of used()) { // back along the direction, to where the drop came from
      const r = 220, a = m.dir * Stain.RAD;
      Draw.line(c, BLUE, () => { c.moveTo(...at(m)); c.lineTo(...at({ x: m.x - r * Math.cos(a), y: m.y - r * Math.sin(a) })); }, { wide: 1.5 });
    }
    c.restore();
    for (const s of w.stains) { // numbered markers, as at a scene
      const [x, y] = at({ x: label(s)[0], y: label(s)[1] }), r = Math.max(9, Math.min(15, zoom * 2.3)), now = s.nr === nr;
      c.fillStyle = '#ffd400'; c.strokeStyle = now ? BLUE : '#111'; c.lineWidth = now ? 4 : 1;
      c.beginPath(); c.rect(x - r, y - r, 2 * r, 2 * r); c.fill(); c.stroke();
      c.fillStyle = '#111'; c.font = `700 ${r * 1.25}px Arial,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s.nr, x, y + 1);
      if (measured[s.nr]?.touched) { c.fillStyle = BLUE; c.fillRect(x - r, y + r - 3, 2 * r, 3); }
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    }
    const mark = (p, colour) => { const [x, y] = at(p); Draw.line(c, colour, () => { c.moveTo(x - 11, y); c.lineTo(x + 11, y); c.moveTo(x, y - 11); c.lineTo(x, y + 11); }, { wide: 3 }); };
    if (done) { const [x, y] = at(w.origin); Draw.line(c, GREEN, () => c.arc(x, y, Exercise.NEAR * zoom, 0, 2 * Math.PI), { dash: [6, 5] }); mark(w.origin, GREEN); }
    if (point) mark(point, BLUE);
  },
});
const label = (s) => [s.x, s.y + (s.y > 88 ? -6.5 : 6.5)];

// ---------- exercises ----------
function open(code) {
  ex = Exercise.build(code);
  measured = {}; point = null; done = null; typed = ''; message = null; showTrue = true;
  if (mode() === 'P') { PatternView.open(); photoView.show(ex.pattern, Draw.pattern(ex.pattern)); return render(); }
  if (mode() === 'W') wallView.show(ex.wall);
  choose(1);
}
function choose(n) {
  nr = n;
  const s = spot(), p = s.photo;
  // The ellipse starts as the same flat shape everywhere, so that it does not give the answer away.
  measured[nr] ??= { x: p.w / 2, y: p.h * 0.57, width: p.w * 0.16, length: p.w * 0.3, dir: 0, touched: false, use: true };
  photoView.show(p, Draw.photo(s.stain, p));
  render();
}
const fresh = () => open(Exercise.newCode(mode(), level));
const keep = (kind, row) => { const all = recall('results', {}); all[kind] = [...(all[kind] ?? []), row].slice(-200); remember('results', all); };

function check(e) {
  e.preventDefault();
  if (done) return;
  const n = Kit.number(typed), say = (...m) => { message = m; $('status').textContent = t(...m); };
  if (mode() === 'P') {
    const missing = PatternView.missing();
    if (missing) return say(missing);
    done = Exercise.scorePattern(ex.pattern, PatternView.answer());
    keep('P', { k: PatternView.name(), ok: done.right });
  } else if (mode() === 'V') {
    if (!mine().touched) return say('needEllipse');
    if (n === null || n < 0 || n > 90) return say('needAngle');
    done = Exercise.scoreStain(ex.stain, mine(), n);
    keep('V', { a: ex.stain.alpha, e: done.error, ok: done.angleRight && done.dirRight });
  } else {
    if (used().length < Exercise.NEEDED) return say('needStains', { n: Exercise.NEEDED });
    if (!point) return say('needPoint');
    if (n === null || n <= 0) return say('needWall');
    done = Exercise.scoreWall(ex.wall, used(), point, n);
    keep('W', { d: done.off, e: done.error, ok: done.pointRight && done.wallRight });
  }
  message = null;
  render();
  $('verdict').focus();
}

// ---------- the measuring sheet ----------
const p = (text, className = '') => el('p', { className }, text);
const line = (ok, text) => el('p', { className: ok ? 'good' : 'bad' }, text);
const table = (head, rows, className = '') => el('table', { className }, el('thead', {}, el('tr', {}, ...head.map((h) => el('th', { scope: 'col' }, h)))), el('tbody', {}, ...rows.map(([h, ...r]) => el('tr', {}, el('th', { scope: 'row' }, h), ...r.map((x) => el('td', {}, x))))));

function answerForm(labelKey, unit) {
  const input = el('input', { type: 'text', id: 'answer', inputMode: 'decimal', autocomplete: 'off', value: typed, disabled: !!done, oninput: (e) => { typed = e.target.value; } });
  return el('form', { onsubmit: check }, el('label', { htmlFor: 'answer' }, t(labelKey)), el('div', { className: 'row' }, input, el('span', {}, unit), ...(done ? [] : [el('button', { className: 'act' }, t('check'))])));
}
const formula = (key) => el('details', { open: opened.has(key), ontoggle: (e) => { if (e.target.open) opened.add(key); else opened.delete(key); } }, el('summary', {}, t('formula')), p(t(key)));
const opened = new Set();
const trueBox = () => el('label', { className: 'check' }, el('input', { type: 'checkbox', checked: showTrue, onchange: (e) => { showTrue = e.target.checked; photoView.paint(); } }), el('span', {}, t('showTrue')));

function sheetStain() {
  const m = mine();
  const size = el('dl', { className: 'size' }, ...[['width', mm(m.width)], ['length', mm(m.length)], ['dir', deg(m.dir, 0)]].map(([k, v]) => el('div', {}, el('dt', {}, t(k)), el('dd', {}, v))));
  const parts = [el('div', { className: 'cell' }, el('h2', {}, t('step1V')), p(t('ellipseHow')), size, ...(done ? [] : [el('button', { type: 'button', id: 'flip', onclick: flip }, t('flip'))])),
    el('div', { className: 'cell' }, el('h2', {}, t('step2V')), answerForm('angle', '°'), ...(done ? [] : [formula('formulaV')]))];
  if (done) {
    const s = ex.stain, d = done, tips = [];
    if (!d.summed) tips.push(line(false, t(`slip_${d.slip}`, { a: deg(d.own) })));
    if (d.reversed) tips.push(line(false, t('reversed')));
    else if (!d.dirRight) tips.push(line(false, t('dirOff', { n: num(d.turn, 0) })));
    if (d.length > Exercise.SIZE) tips.push(line(false, t(s.tail ? 'tooLongTail' : 'tooLong')));
    if (d.length < -Exercise.SIZE) tips.push(line(false, t('tooShort')));
    if (d.width > Exercise.SIZE) tips.push(line(false, t('tooWide')));
    if (d.width < -Exercise.SIZE) tips.push(line(false, t('tooNarrow')));
    if (d.angleRight && !d.sizeRight) tips.push(p(t('lucky')));
    parts.push(el('div', { className: 'cell' }, el('h2', { id: 'verdict', tabIndex: -1, className: d.angleRight && d.dirRight ? 'good' : 'bad' }, t(d.angleRight && d.dirRight ? 'rightV' : d.angleRight ? 'halfV' : 'wrongV')),
      table(['', t('you'), t('real'), t('off')], [
        [t('width'), mm(m.width), mm(s.width), signed(d.width * 100, (x) => `${num(x, 0)}%`)], [t('length'), mm(m.length), mm(s.length), signed(d.length * 100, (x) => `${num(x, 0)}%`)],
        [t('dir'), deg(m.dir, 0), deg(s.dir, 0), deg(d.off, 0)], [t('angle'), deg(Kit.number(typed)), deg(s.alpha), signed(d.error, deg)]]),
      ...tips, p(t('range', { a: deg(d.low), b: deg(d.high) }), 'dim'), trueBox()));
  }
  return parts;
}
function sheetWall() {
  const list = used(), rows = point ? Exercise.heights(list, point) : [];
  const all = Object.entries(measured).filter(([, m]) => m.touched);
  const parts = [el('div', { className: 'cell' }, el('h2', {}, t('step1W')), p(t('wallHow', { n: Exercise.NEEDED })), ...(done ? [] : [el('button', { type: 'button', id: 'flip', onclick: flip }, t('flip'))])),
    el('div', { className: 'cell' }, el('h2', {}, t('step2W')), p(t('pointHow')),
      ...(all.length ? [table([t('stain'), t('angleShort'), t('distance'), ...(done ? [t('toWall')] : []), t('use')], all.map(([n, m]) => {
        const r = rows.find((q) => q.nr === Number(n));
        return [el('button', { type: 'button', className: 'nr', ariaLabel: t('openStain', { n }), ariaPressed: Number(n) === nr, onclick: () => choose(Number(n)) }, n), deg(Exercise.angle(m.width, m.length)), r ? num(r.d, 1) : '–', ...(done ? [r ? num(r.z, 1) : '–'] : []),
          el('label', { className: 'tick' }, el('input', { type: 'checkbox', checked: m.use, disabled: !!done, ariaLabel: t('useStain', { n }), onchange: (e) => { m.use = e.target.checked; renderTask(); wallView.paint(); } }))];
      }))] : [p(t('noneYet'), 'dim')])),
    el('div', { className: 'cell' }, el('h2', {}, t('step3W')), answerForm('toWallLong', 'cm'), ...(done ? [] : [formula('formulaW')]))];
  if (done) {
    const d = done, o = ex.wall.origin, ok = d.pointRight && d.wallRight, names = (list) => list.join(', ');
    parts.push(el('div', { className: 'cell' }, el('h2', { id: 'verdict', tabIndex: -1, className: ok ? 'good' : 'bad' }, t(ok ? 'rightW' : d.pointRight || d.wallRight ? 'halfW' : 'wrongW')),
      line(d.pointRight, t('pointOff', { d: cm(d.off), n: num(Exercise.NEAR) })),
      line(d.wallRight, t('wallOff', { a: cm(Kit.number(typed)), b: cm(o.z), n: num(Exercise.FAR * 100) })),
      ...(d.summed ? [] : [line(false, t('ownWall', { a: cm(d.own) }))]),
      ...(d.reversed.length ? [line(false, t('reversedW', { list: names(d.reversed) }))] : []),
      ...(d.other.length ? [line(false, t('otherUsed', { list: names(d.other) }))] : []),
      ...(d.steep.length ? [line(false, t('steepUsed', { list: names(d.steep) }))] : []),
      ...['other', 'steep'].flatMap((k) => { const l = ex.wall.stains.filter((s) => s.kind === k && !d[k].includes(s.nr)).map((s) => s.nr); return l.length ? [p(t(`${k}Free`, { list: names(l) }))] : []; }),
      p(t('seeWall'), 'dim'), trueBox()));
  }
  return parts;
}
// Rebuilds the sheet, and keeps the keyboard where it was.
function renderTask() {
  const list = () => [...$('task').querySelectorAll('button, input, summary')], held = list().indexOf(document.activeElement);
  $('task').replaceChildren(...{ V: sheetStain, W: sheetWall, P: PatternView.sheet }[mode()]());
  if (held >= 0) { const e = list()[held]; e?.focus({ preventScroll: true }); if (e?.type === 'text') e.setSelectionRange(e.value.length, e.value.length); }
  $('status').textContent = message ? t(...message) : '';
}
function renderResults() {
  const all = recall('results', {}), avg = (list) => list.reduce((a, b) => a + b, 0) / list.length, rows = [];
  if (all.V) {
    rows.push(['modeV', t('ofTotal', { n: all.V.filter((r) => r.ok).length, total: all.V.length })], ['r_off', deg(avg(all.V.map((r) => Math.abs(r.e))))], ['r_bias', signed(avg(all.V.map((r) => r.e)), deg)]);
    const [low, high] = [all.V.filter((r) => r.a < 45), all.V.filter((r) => r.a >= 45)];
    if (low.length && high.length) rows.push(['r_low', deg(avg(low.map((r) => Math.abs(r.e))))], ['r_high', deg(avg(high.map((r) => Math.abs(r.e))))]);
  }
  if (all.W) rows.push(['modeW', t('ofTotal', { n: all.W.filter((r) => r.ok).length, total: all.W.length })], ['r_point', cm(avg(all.W.map((r) => r.d)))], ['r_wall', cm(avg(all.W.map((r) => Math.abs(r.e))))]);
  if (all.P) {
    rows.push(['modeP', t('ofTotal', { n: all.P.filter((r) => r.ok).length, total: all.P.length })]);
    for (const k of [...Pattern.KINDS, 'void']) { const l = all.P.filter((r) => r.k === k); if (l.length) rows.push([`k_${k}`, t('ofTotal', { n: l.filter((r) => r.ok).length, total: l.length })]); }
  }
  $('results').replaceChildren(...(rows.length ? rows.map(([k, v]) => el('tr', {}, el('th', { scope: 'row' }, t(k)), el('td', {}, v))) : [el('tr', {}, el('td', {}, t('noResults')))]));
  $('clear').hidden = !rows.length;
  showProgress($('results'), ['V', 'W', 'P'].filter((k) => all[k]).map((k) => [...bothNames('mode' + k), all[k].filter((r) => r.ok).length, all[k].length]));
}
function render() {
  document.querySelectorAll('#modes button').forEach((b) => b.setAttribute('aria-current', b.dataset.mode === mode()));
  document.querySelectorAll('#levels input').forEach((i) => { i.checked = Number(i.value) === level; });
  for (const k of ['method', 'controls', 'sources']) $(k).replaceChildren(...TEXT[lang][k].map((x) => el('li', {}, ...(Array.isArray(x) ? [el('a', { href: x[1], target: '_blank', rel: 'noreferrer' }, x[0])] : [x]))));
  document.querySelectorAll('.zoom').forEach((z) => {
    const v = { photo: photoView, wall: wallView }[z.dataset.view];
    z.replaceChildren(...[['−', 'zoomOut', () => v.zoomBy(1 / 1.4)], ['+', 'zoomIn', () => v.zoomBy(1.4)], [t('whole'), 'zoomAll', () => v.fit()]].map(([text, name, onclick]) => el('button', { type: 'button', title: t(name), ariaLabel: t(name), onclick }, text)));
  });
  $('wallPane').hidden = mode() !== 'W';
  $('stage').classList.toggle('two', mode() === 'W');
  $('photoName').textContent = mode() === 'W' ? t('stainNr', { n: nr }) : t(mode() === 'P' ? 'photoP' : 'photo');
  $('photoView').ariaLabel = $('photoName').textContent;
  $('wallView').ariaLabel = t('wall');
  $('code').value = ex.code;
  renderTask();
  renderResults();
  photoView.paint(); wallView.paint();
}

document.querySelectorAll('#modes button').forEach((b) => { b.onclick = () => { if (b.dataset.mode !== mode()) open(Exercise.newCode(b.dataset.mode, level)); }; });
document.querySelectorAll('#levels input').forEach((i) => { i.onchange = () => { level = Number(i.value); remember('level', level); fresh(); }; });
$('codeForm').onsubmit = (e) => {
  e.preventDefault();
  const c = Exercise.parse($('code').value);
  if (c) { level = c.level; open(c.code); } else { message = ['badCode']; $('status').textContent = t('badCode'); }
};
$('next').onclick = fresh;
open(Exercise.newCode('V', level));
start();
$('clear').onclick = () => { remember('results', {}); render(); };
