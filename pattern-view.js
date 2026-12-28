'use strict';
// The exercise "Patterns": three questions about one photo. app.js calls this; the helpers used here come from there.
const PatternView = (() => {
  let kind, aim, noAim, object, spot; // aim: { x, y, dir }, x and y are the tail; object: an id, 'none' or null; spot: where its outline lies
  const real = () => ex.pattern, reachOf = () => real().w * 0.22;
  const tip = (a) => ({ x: a.x + reachOf() * Math.cos(a.dir * Stain.RAD), y: a.y + reachOf() * Math.sin(a.dir * Stain.RAD) });
  const shape = () => (object && object !== 'none' ? Pattern.OBJECTS[object] : null);
  const knob = () => { const r = shape().h / 2 + real().w * 0.045, a = (spot.rot + 90) * Stain.RAD; return { x: spot.x + r * Math.cos(a), y: spot.y + r * Math.sin(a) }; }; // turns the outline
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const redraw = () => { message = null; $('status').textContent = ''; photoView.paint(); };
  const update = () => { redraw(); renderTask(); };

  function open() { kind = aim = object = null; noAim = false; spot = { x: real().w / 2, y: real().h * 0.57, rot: 0 }; }
  const missing = () => (!kind ? 'needKind' : !aim && !noAim ? 'needAim' : !object ? 'needObject' : null);
  const answer = () => ({ kind, dir: noAim ? null : aim.dir, object: object === 'none' ? null : object });
  const name = () => (real().kind === 'impact' && real().object ? 'void' : real().kind);

  function grab(p, reach) {
    if (aim) {
      const t = tip(aim);
      if (far(t, p) <= reach) return (now) => { aim.dir = Stain.norm(Math.atan2(now.y - aim.y, now.x - aim.x) / Stain.RAD); redraw(); };
      if (far(aim, p) <= reach) { const off = [aim.x - p.x, aim.y - p.y]; return (now) => { aim.x = now.x + off[0]; aim.y = now.y + off[1]; redraw(); }; }
    }
    if (!shape()) return null;
    if (far(knob(), p) <= reach) return (now) => { spot.rot = Stain.norm(Math.atan2(now.y - spot.y, now.x - spot.x) / Stain.RAD - 90); redraw(); };
    if (far(spot, p) > reach && !Pattern.inside([Pattern.place(shape().loops[0], spot)], p.x, p.y)) return null;
    const off = [spot.x - p.x, spot.y - p.y];
    return (now) => { spot.x = now.x + off[0]; spot.y = now.y + off[1]; redraw(); };
  }
  function key(e) {
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], step = real().w * (e.shiftKey ? 0.02 : 0.004), turn = e.shiftKey ? 2 : -2;
    if (arrow && shape()) { spot.x += arrow[0] * step; spot.y += arrow[1] * step; }
    else if (/^r$/i.test(e.key) && shape()) spot.rot = Stain.norm(spot.rot + turn);
    else if (/^d$/i.test(e.key) && aim) aim.dir = Stain.norm(aim.dir + turn);
    else return false;
    redraw();
    return true;
  }
  function draw(c, at, zoom) {
    const x = real(), placed = (id, where) => Pattern.OBJECTS[id].loops.map((l) => Pattern.place(l, where)), px = (p) => at({ x: p[0], y: p[1] });
    const [x0, y0] = at({ x: 0, y: x.h }), [x1, y1] = at({ x: x.w, y: 0 });
    c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
    if (x.stains.length) Draw.spatter(c, x.stains, at, zoom, x.sharp ? placed(x.object, x.place) : null);
    c.restore();
    const outline = (loops, colour, dash) => { for (const l of loops) Draw.line(c, colour, () => { l.forEach((p, i) => (i ? c.lineTo(...px(p)) : c.moveTo(...px(p)))); c.closePath(); }, { dash }); };
    if (shape()) {
      outline(placed(object, spot), BLUE);
      if (!done) { const top = Pattern.place([[0, shape().h / 2]], spot)[0]; Draw.line(c, BLUE, () => { c.moveTo(...px(top)); c.lineTo(...at(knob())); }); Draw.dot(c, at(knob()), BLUE); }
    }
    if (aim) { Draw.arrow(c, at(aim), aim.dir, BLUE, reachOf() * zoom); if (!done) { Draw.dot(c, at(aim), BLUE); Draw.dot(c, at(tip(aim)), BLUE); } }
    if (!done || !showTrue) return;
    if (x.object) outline(placed(x.object, x.place), GREEN, [7, 6]);
    if (x.dir !== null) {
      const from = x.smear ?? { x: x.w / 2, y: x.h * 0.58 }, n = (x.dir + 90) * Stain.RAD, aside = x.w * 0.12, l = reachOf() * 1.2, a = x.dir * Stain.RAD; // beside the pattern, so that it stays visible
      Draw.arrow(c, at({ x: from.x + aside * Math.cos(n) - (l / 2) * Math.cos(a), y: from.y + aside * Math.sin(n) - (l / 2) * Math.sin(a) }), x.dir, GREEN, l * zoom);
    }
  }

  const choice = (group, options, chosen, pick) => el('div', { className: 'choice', role: 'radiogroup', ariaLabel: t(group) }, ...options.map(([id, text, extra = []]) => el('label', {}, el('input', { type: 'radio', name: group, value: id, checked: chosen === id, disabled: !!done, onchange: () => { pick(id); update(); } }), ...extra, el('span', {}, text), ...(Pattern.OBJECTS[id] ? [el('small', {}, t('size', { w: num(Pattern.OBJECTS[id].w, 1), h: num(Pattern.OBJECTS[id].h, 1) }))] : []))));
  function icon(id) { // every object at the same scale
    const make = (tag, props) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) n.setAttribute(k, v); return n; };
    const svg = make('svg', { viewBox: '-15 -15 30 30', 'aria-hidden': 'true' });
    svg.append(make('path', { d: Pattern.OBJECTS[id].loops.map((l) => `M${l.map(([a, b]) => `${a.toFixed(2)} ${(-b).toFixed(2)}`).join('L')}Z`).join('') }));
    return svg;
  }
  function sheet() {
    const parts = [
      el('div', { className: 'cell' }, el('h2', {}, t('step1P')), choice('step1P', Pattern.KINDS.map((k) => [k, t(`k_${k}`)]), kind, (k) => { kind = k; })),
      el('div', { className: 'cell' }, el('h2', {}, t('step2P')), choice('step2P', [['arrow', t('aimSet')], ['none', t('aimNone')]], aim ? 'arrow' : noAim ? 'none' : null, (k) => { noAim = k === 'none'; aim = noAim ? null : { x: real().w * 0.12, y: real().h * 0.9, dir: 0 }; }), ...(aim && !done ? [p(t('aimHow'))] : [])),
      el('div', { className: 'cell' }, el('h2', {}, t('step3P')), ...(done ? [] : [p(t('objectHow'))]), choice('step3P', [...real().options.map((id) => [id, t(`o_${id}`), [icon(id)]]), ['none', t('objectNone')]], object, (k) => { object = k; }))];
    if (!done) return [...parts, el('div', { className: 'cell' }, el('button', { type: 'button', className: 'act', id: 'checkP', onclick: check }, t('check')))];
    const d = done, x = real(), n = [d.kindRight, d.dirRight, d.objectRight].filter(Boolean).length, thing = (id) => t(id ? `o_${id}` : 'objectNone'), off = { a: d.off === null ? '' : deg(d.off, 0), n: num(Exercise.AIM) };
    const dir = d.dirRight ? (d.off === null ? 'dirNoneRight' : 'dirRight') : d.reversed ? 'dirReversed' : x.dir === null ? 'dirInvented' : d.off === null ? 'dirMissed' : 'dirWrong';
    return [el('div', { className: 'cell' }, el('h2', { id: 'verdict', tabIndex: -1, className: d.right ? 'good' : 'bad' }, t(d.right ? 'rightP' : n ? 'halfP' : 'wrongP', { n })),
      line(d.kindRight, t(d.kindRight ? 'kindRight' : 'kindWrong', { a: t(`k_${kind}`), b: t(`k_${x.kind}`) })),
      line(d.dirRight, t(dir, off)),
      line(d.objectRight, x.object ? t(d.objectRight ? 'objectRight' : 'objectWrong', { a: thing(object === 'none' ? null : object), b: thing(x.object) }) : t('objectNo')),
      p(t(`why_${x.unclear ? 'unclear' : name()}`)),
      ...(x.dir !== null || x.object ? [el('label', { className: 'check' }, el('input', { type: 'checkbox', checked: showTrue, onchange: (e) => { showTrue = e.target.checked; photoView.paint(); } }), el('span', {}, t('showTrueP')))] : [])), ...parts];
  }
  return { open, missing, answer, name, grab, key, draw, sheet };
})();
